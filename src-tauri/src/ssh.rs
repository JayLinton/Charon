use std::collections::HashMap;
use std::sync::{Arc, Mutex, OnceLock};
use std::time::Duration;

#[cfg(windows)]
use russh::keys::agent::client::AgentClient;
use russh::keys::ssh_key::{Algorithm, HashAlg, PublicKey};
use russh::keys::{load_secret_key, PrivateKeyWithHashAlg};
use russh::{client, ChannelMsg, Disconnect};
use russh_sftp::client::SftpSession;
use serde::Serialize;
use tauri::{AppHandle, Emitter, State};
use tokio::sync::mpsc;

use crate::db;
use crate::host_commands::DbState;
use crate::logging;
use crate::secrets;

const CONNECT_TIMEOUT: Duration = Duration::from_secs(20);

#[derive(Default)]
pub struct SshManager {
    sessions: Arc<Mutex<HashMap<String, mpsc::UnboundedSender<Command>>>>,
}

enum Command {
    Write(String),
    Resize(u32, u32),
    Close,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HostKeyInfo {
    pub host_id: String,
    pub host_name: String,
    pub via: String,
    pub key_type: String,
    pub fingerprint: String,
    pub public_key: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SshConnectResult {
    pub status: String,
    pub session_id: Option<String>,
    pub host_key: Option<HostKeyInfo>,
    pub message: Option<String>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct SshDataEvent {
    session_id: String,
    data: String,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct SshStatusEvent {
    session_id: String,
    status: String,
    message: Option<String>,
}

pub(crate) struct ClientHandler {
    host_id: String,
    host_name: String,
    via: String,
    known: HashMap<String, String>,
    observed: Arc<Mutex<Option<HostKeyInfo>>>,
    remote_target: Option<(String, u16)>,
}

impl client::Handler for ClientHandler {
    type Error = russh::Error;

    async fn check_server_key(&mut self, key: &PublicKey) -> Result<bool, Self::Error> {
        let key_type = key.algorithm().to_string();
        let fingerprint = key.fingerprint(HashAlg::Sha256).to_string();
        if let Ok(mut observed) = self.observed.lock() {
            *observed = Some(HostKeyInfo {
                host_id: self.host_id.clone(),
                host_name: self.host_name.clone(),
                via: self.via.clone(),
                key_type: key_type.clone(),
                fingerprint: fingerprint.clone(),
                public_key: key.to_openssh().unwrap_or_default(),
            });
        }
        Ok(self
            .known
            .get(&key_type)
            .is_some_and(|known| known == &fingerprint))
    }

    async fn server_channel_open_forwarded_tcpip(
        &mut self,
        channel: russh::Channel<client::Msg>,
        _connected_address: &str,
        _connected_port: u32,
        _originator_address: &str,
        _originator_port: u32,
        _session: &mut client::Session,
    ) -> Result<(), Self::Error> {
        let Some((target_host, target_port)) = self.remote_target.clone() else {
            return Ok(());
        };
        tokio::spawn(async move {
            let Ok(mut local) =
                tokio::net::TcpStream::connect((target_host.as_str(), target_port)).await
            else {
                return;
            };
            let mut remote = channel.into_stream();
            let _ = tokio::io::copy_bidirectional(&mut local, &mut remote).await;
        });
        Ok(())
    }
}

fn result(
    status: &str,
    session_id: Option<String>,
    host_key: Option<HostKeyInfo>,
    message: Option<String>,
) -> SshConnectResult {
    SshConnectResult {
        status: status.into(),
        session_id,
        host_key,
        message,
    }
}

fn handler_for(
    host: &db::HostDto,
    via: &str,
    known: HashMap<String, String>,
) -> (ClientHandler, Arc<Mutex<Option<HostKeyInfo>>>) {
    let observed = Arc::new(Mutex::new(None::<HostKeyInfo>));
    (
        ClientHandler {
            host_id: host.id.clone(),
            host_name: host.name.clone(),
            via: via.into(),
            known,
            observed: observed.clone(),
            remote_target: None,
        },
        observed,
    )
}

fn handler_for_remote(
    host: &db::HostDto,
    via: &str,
    known: HashMap<String, String>,
    target: (String, u16),
) -> (ClientHandler, Arc<Mutex<Option<HostKeyInfo>>>) {
    let (mut handler, observed) = handler_for(host, via, known);
    if handler.remote_target.is_none() {
        handler.remote_target = Some(target);
    }
    (handler, observed)
}

fn host_key_failure(
    observed: &Arc<Mutex<Option<HostKeyInfo>>>,
    known: &HashMap<String, String>,
) -> Option<SshConnectResult> {
    let info = observed.lock().ok().and_then(|value| value.clone())?;
    let label = if info.via == "jump" {
        format!("跳板机 {}", info.host_name)
    } else {
        format!("主机 {}", info.host_name)
    };
    match known.get(&info.key_type) {
        Some(fingerprint) if fingerprint != &info.fingerprint => Some(result(
            "host_key_changed",
            None,
            Some(info),
            Some(format!(
                "{label}的主机密钥与上次记录不一致，请确认指纹后再继续"
            )),
        )),
        None => Some(result(
            "host_key",
            None,
            Some(info),
            Some(format!("首次连接{label}，需要确认主机指纹")),
        )),
        _ => None,
    }
}

fn client_config() -> Arc<client::Config> {
    Arc::new(client::Config {
        keepalive_interval: Some(Duration::from_secs(30)),
        keepalive_max: 3,
        ..Default::default()
    })
}

/// Resolve a jump chain from `target` upwards. The result is ordered from the
/// nearest jump to the root jump.
pub(crate) fn resolve_jump_hosts(
    conn: &rusqlite::Connection,
    target: &db::HostDto,
    override_id: Option<&str>,
) -> Result<Vec<db::HostDto>, String> {
    let first = override_id
        .map(str::trim)
        .filter(|value| !value.is_empty() && *value != "0")
        .map(str::to_string)
        .unwrap_or_else(|| target.jump_host_id.clone());
    let first = first.trim();
    if first.is_empty() || first == "0" {
        return Ok(Vec::new());
    }

    let mut jumps = Vec::new();
    let mut seen = std::collections::HashSet::new();
    seen.insert(target.id.clone());
    let mut next = Some(
        first
            .parse::<i64>()
            .map_err(|_| "无效的跳板机 id".to_string())?,
    );
    while let Some(jump_id) = next {
        if jumps.len() >= 8 {
            return Err("跳板机层级过深（最多 8 级）".into());
        }
        let key = jump_id.to_string();
        if !seen.insert(key) {
            return Err("跳板机链路存在循环".into());
        }
        let jump = db::get(conn, jump_id)?.ok_or_else(|| "跳板机不存在".to_string())?;
        if jump.id == target.id {
            return Err("跳板机不能是当前主机".into());
        }
        if jump.protocol != "ssh" {
            return Err(format!("跳板机 {} 的协议不是 SSH", jump.name));
        }
        let next_id = jump
            .jump_host_id
            .trim()
            .parse::<i64>()
            .ok()
            .filter(|value| *value > 0);
        jumps.push(jump);
        next = next_id;
    }
    Ok(jumps)
}

fn load_known(
    conn: &rusqlite::Connection,
    host: &db::HostDto,
) -> Result<HashMap<String, String>, String> {
    Ok(db::list_host_keys(conn, &host.ip, host.port)?
        .into_iter()
        .collect())
}

async fn authenticate_jump(
    session: client::Handle<ClientHandler>,
    jump: &db::HostDto,
) -> Result<client::Handle<ClientHandler>, SshConnectResult> {
    let method = jump.auth_method.as_str();
    if !matches!(method, "password" | "key" | "agent") {
        return Err(result(
            "error",
            None,
            None,
            Some(format!("跳板机 {} 的认证方式不支持", jump.name)),
        ));
    }
    let password = if method == "password" {
        match secrets::get(&jump.id).ok().flatten() {
            Some(value) => Some(value),
            None => {
                return Err(result(
                    "error",
                    None,
                    None,
                    Some(format!("跳板机 {} 需要密码，请先保存密码", jump.name)),
                ))
            }
        }
    } else {
        None
    };
    match authenticate_handle(session, jump, method, password, None).await {
        Ok((session, true)) => Ok(session),
        Ok((_, false)) => Err(result(
            "auth_failed",
            None,
            None,
            Some(format!("跳板机 {} 认证失败，请检查账号或凭据", jump.name)),
        )),
        Err(message) => Err(result(
            "error",
            None,
            None,
            Some(format!("跳板机 {} 认证失败：{message}", jump.name)),
        )),
    }
}

pub(crate) struct ChainSessions {
    pub target: client::Handle<ClientHandler>,
    pub jumps: Vec<client::Handle<ClientHandler>>,
}

/// Connect the jump chain from the root down to the target. Every intermediate
/// SSH session stays alive in `ChainSessions` until the caller closes it.
pub(crate) async fn connect_host_chain(
    db_state: &DbState,
    host: &db::HostDto,
    jumps: &[db::HostDto],
    method: &str,
    password: Option<String>,
    passphrase: Option<String>,
    target_remote: Option<(String, u16)>,
) -> Result<ChainSessions, SshConnectResult> {
    let mut jump_sessions: Vec<client::Handle<ClientHandler>> = Vec::new();
    let known_host = {
        let conn = db_state
            .db
            .lock()
            .map_err(|_| result("error", None, None, Some("数据库繁忙".into())))?;
        load_known(&conn, host).map_err(|message| result("error", None, None, Some(message)))?
    };

    for (index, jump) in jumps.iter().rev().enumerate() {
        let known = {
            let conn = db_state
                .db
                .lock()
                .map_err(|_| result("error", None, None, Some("数据库繁忙".into())))?;
            load_known(&conn, jump).map_err(|message| result("error", None, None, Some(message)))?
        };
        let session = if index == 0 {
            match connect_tcp(jump, known, "jump").await {
                Ok(session) => session,
                Err(failure) => return Err(failure),
            }
        } else {
            let previous = jump_sessions.last().expect("previous jump");
            let channel = previous
                .channel_open_direct_tcpip(jump.ip.as_str(), jump.port as u32, "127.0.0.1", 0)
                .await
                .map_err(|error| {
                    result(
                        "error",
                        None,
                        None,
                        Some(format!("跳板机建立转发通道失败：{error}")),
                    )
                })?;
            let stream = channel.into_stream();
            match connect_stream(jump, known, stream, "jump").await {
                Ok(session) => session,
                Err(failure) => return Err(failure),
            }
        };
        jump_sessions.push(authenticate_jump(session, jump).await?);
    }

    let target = if let Some(previous) = jump_sessions.last() {
        let channel = previous
            .channel_open_direct_tcpip(host.ip.as_str(), host.port as u32, "127.0.0.1", 0)
            .await
            .map_err(|error| {
                result(
                    "error",
                    None,
                    None,
                    Some(format!("跳板机建立目标转发通道失败：{error}")),
                )
            })?;
        let stream = channel.into_stream();
        let connected = match target_remote.clone() {
            Some(target) => connect_stream_remote(host, known_host, stream, target).await,
            None => connect_stream(host, known_host, stream, "target").await,
        };
        match connected {
            Ok(session) => session,
            Err(failure) => return Err(failure),
        }
    } else {
        let connected = match target_remote.clone() {
            Some(target) => connect_tcp_remote(host, known_host, target).await,
            None => connect_tcp(host, known_host, "target").await,
        };
        match connected {
            Ok(session) => session,
            Err(failure) => return Err(failure),
        }
    };

    let (target, authenticated) = authenticate_handle(target, host, method, password, passphrase)
        .await
        .map_err(|message| result("error", None, None, Some(message)))?;
    if !authenticated {
        let message = match method {
            "key" => "私钥认证失败，请确认公钥已加入目标机 authorized_keys",
            "agent" => "SSH Agent 中没有被目标机接受的私钥",
            _ => "用户名或密码错误",
        };
        return Err(result("auth_failed", None, None, Some(message.into())));
    }

    Ok(ChainSessions {
        target,
        jumps: jump_sessions,
    })
}

pub(crate) async fn connect_tcp(
    host: &db::HostDto,
    known: HashMap<String, String>,
    via: &str,
) -> Result<client::Handle<ClientHandler>, SshConnectResult> {
    let (handler, observed) = handler_for(host, via, known.clone());
    let config = client_config();
    match tokio::time::timeout(
        CONNECT_TIMEOUT,
        client::connect(config, (host.ip.as_str(), host.port), handler),
    )
    .await
    {
        Ok(Ok(session)) => Ok(session),
        Ok(Err(error)) => {
            if let Some(failure) = host_key_failure(&observed, &known) {
                return Err(failure);
            }
            Err(result(
                "error",
                None,
                None,
                Some(format!("SSH 连接失败：{error}")),
            ))
        }
        Err(_) => Err(result(
            "error",
            None,
            None,
            Some("SSH 连接超时，请检查地址、端口和网络".into()),
        )),
    }
}

pub(crate) async fn connect_tcp_remote(
    host: &db::HostDto,
    known: HashMap<String, String>,
    target: (String, u16),
) -> Result<client::Handle<ClientHandler>, SshConnectResult> {
    let (handler, observed) = handler_for_remote(host, "remote", known.clone(), target);
    let config = client_config();
    match tokio::time::timeout(
        CONNECT_TIMEOUT,
        client::connect(config, (host.ip.as_str(), host.port), handler),
    )
    .await
    {
        Ok(Ok(session)) => Ok(session),
        Ok(Err(error)) => {
            if let Some(failure) = host_key_failure(&observed, &known) {
                return Err(failure);
            }
            Err(result(
                "error",
                None,
                None,
                Some(format!("SSH 连接失败：{error}")),
            ))
        }
        Err(_) => Err(result(
            "error",
            None,
            None,
            Some("SSH 连接超时，请检查地址、端口和网络".into()),
        )),
    }
}

async fn connect_stream<R>(
    host: &db::HostDto,
    known: HashMap<String, String>,
    stream: R,
    via: &str,
) -> Result<client::Handle<ClientHandler>, SshConnectResult>
where
    R: tokio::io::AsyncRead + tokio::io::AsyncWrite + Unpin + Send + 'static,
{
    connect_stream_inner(host, known, stream, via, None).await
}

async fn connect_stream_remote<R>(
    host: &db::HostDto,
    known: HashMap<String, String>,
    stream: R,
    target: (String, u16),
) -> Result<client::Handle<ClientHandler>, SshConnectResult>
where
    R: tokio::io::AsyncRead + tokio::io::AsyncWrite + Unpin + Send + 'static,
{
    connect_stream_inner(host, known, stream, "remote", Some(target)).await
}

async fn connect_stream_inner<R>(
    host: &db::HostDto,
    known: HashMap<String, String>,
    stream: R,
    via: &str,
    remote_target: Option<(String, u16)>,
) -> Result<client::Handle<ClientHandler>, SshConnectResult>
where
    R: tokio::io::AsyncRead + tokio::io::AsyncWrite + Unpin + Send + 'static,
{
    let (handler, observed) = match remote_target {
        Some(target) => handler_for_remote(host, via, known.clone(), target),
        None => handler_for(host, via, known.clone()),
    };
    let config = client_config();
    match tokio::time::timeout(
        CONNECT_TIMEOUT,
        client::connect_stream(config, stream, handler),
    )
    .await
    {
        Ok(Ok(session)) => Ok(session),
        Ok(Err(error)) => {
            if let Some(failure) = host_key_failure(&observed, &known) {
                return Err(failure);
            }
            Err(result(
                "error",
                None,
                None,
                Some(format!("通过跳板机建立 SSH 连接失败：{error}")),
            ))
        }
        Err(_) => Err(result(
            "error",
            None,
            None,
            Some("通过跳板机建立 SSH 连接超时".into()),
        )),
    }
}

#[cfg(windows)]
async fn authenticate_agent(
    session: &mut client::Handle<ClientHandler>,
    user: String,
) -> Result<client::AuthResult, String> {
    let mut agent = AgentClient::connect_named_pipe(r"\\.\pipe\openssh-ssh-agent")
        .await
        .map_err(|error| {
            format!("SSH Agent 不可用，请启动 Windows OpenSSH Authentication Agent：{error}")
        })?
        .dynamic();
    let identities = agent
        .request_identities()
        .await
        .map_err(|error| format!("无法读取 SSH Agent 中的私钥：{error}"))?;
    if identities.is_empty() {
        return Err("SSH Agent 中没有可用私钥，请先执行 ssh-add".into());
    }
    let mut last_failure = None;
    for key in identities {
        let hash = if matches!(key.algorithm(), Algorithm::Rsa { .. }) {
            session
                .best_supported_rsa_hash()
                .await
                .map_err(|error| format!("协商算法失败：{error}"))?
                .flatten()
        } else {
            None
        };
        let auth = session
            .authenticate_publickey_with(user.clone(), key, hash, &mut agent)
            .await
            .map_err(|error| format!("SSH Agent 签名失败：{error}"))?;
        if auth.success() {
            return Ok(auth);
        }
        last_failure = Some(auth);
    }
    let _ = last_failure;
    Err("SSH Agent 中没有被目标机接受的私钥，请确认公钥已加入 authorized_keys".into())
}

#[cfg(windows)]
fn authenticate_agent_on_thread(
    mut session: client::Handle<ClientHandler>,
    user: String,
) -> Result<(client::Handle<ClientHandler>, bool), String> {
    let (tx, rx) = std::sync::mpsc::channel();
    std::thread::spawn(move || {
        let result = match tokio::runtime::Builder::new_current_thread()
            .enable_all()
            .build()
        {
            Ok(runtime) => runtime
                .block_on(authenticate_agent(&mut session, user))
                .map(|auth| auth.success()),
            Err(error) => Err(format!("SSH Agent 运行时失败：{error}")),
        };
        let _ = tx.send((session, result));
    });
    let (session, result) = rx
        .recv()
        .map_err(|_| "SSH Agent 认证线程异常".to_string())?;
    Ok((session, result?))
}

fn default_key_path() -> Option<String> {
    let home = std::env::var("USERPROFILE").ok()?;
    for name in ["id_ed25519", "id_rsa", "id_ecdsa"] {
        let path = std::path::PathBuf::from(&home).join(".ssh").join(name);
        if path.is_file() {
            return Some(path.to_string_lossy().into_owned());
        }
    }
    None
}

pub(crate) async fn authenticate_handle(
    mut session: client::Handle<ClientHandler>,
    host: &db::HostDto,
    method: &str,
    password: Option<String>,
    passphrase: Option<String>,
) -> Result<(client::Handle<ClientHandler>, bool), String> {
    let authenticated = match method {
        "key" => {
            let key_path = if host.key_path.trim().is_empty() {
                default_key_path().ok_or_else(|| {
                    "未找到默认私钥（~/.ssh/id_ed25519 或 id_rsa），请选择私钥文件".to_string()
                })?
            } else {
                host.key_path.trim().to_string()
            };
            let passphrase = passphrase.filter(|value| !value.is_empty());
            let key = load_secret_key(&key_path, passphrase.as_deref())
                .map_err(|error| format!("无法读取私钥（{key_path}）：{error}"))?;
            let hash = session
                .best_supported_rsa_hash()
                .await
                .map_err(|error| format!("协商算法失败：{error}"))?
                .flatten();
            session
                .authenticate_publickey(
                    host.user.clone(),
                    PrivateKeyWithHashAlg::new(Arc::new(key), hash),
                )
                .await
                .map_err(|error| format!("认证失败：{error}"))?
                .success()
        }
        "agent" => {
            let user = host.user.clone();
            let outcome =
                tokio::task::spawn_blocking(move || authenticate_agent_on_thread(session, user))
                    .await
                    .map_err(|error| format!("SSH Agent 认证任务失败：{error}"))?;
            let (returned, authenticated) = outcome?;
            session = returned;
            authenticated
        }
        _ => {
            let password = password.unwrap_or_default();
            session
                .authenticate_password(host.user.clone(), password)
                .await
                .map_err(|error| format!("认证失败：{error}"))?
                .success()
        }
    };
    Ok((session, authenticated))
}

pub(crate) struct CachedSftp {
    pub target: Arc<client::Handle<ClientHandler>>,
    _jumps: Vec<Arc<client::Handle<ClientHandler>>>,
}

pub struct SftpConnection {
    pub sftp: SftpSession,
    _handles: Arc<CachedSftp>,
}

static SFTP_HANDLES: OnceLock<tokio::sync::Mutex<HashMap<String, Arc<CachedSftp>>>> =
    OnceLock::new();

struct CachedExec {
    target: Arc<client::Handle<ClientHandler>>,
    _jumps: Vec<Arc<client::Handle<ClientHandler>>>,
}

static EXEC_HANDLES: OnceLock<tokio::sync::Mutex<HashMap<String, Arc<CachedExec>>>> =
    OnceLock::new();

fn exec_handles() -> &'static tokio::sync::Mutex<HashMap<String, Arc<CachedExec>>> {
    EXEC_HANDLES.get_or_init(|| tokio::sync::Mutex::new(HashMap::new()))
}

fn sftp_handles() -> &'static tokio::sync::Mutex<HashMap<String, Arc<CachedSftp>>> {
    SFTP_HANDLES.get_or_init(|| tokio::sync::Mutex::new(HashMap::new()))
}

async fn connect_sftp_handle(
    db_state: &DbState,
    host: &db::HostDto,
) -> Result<Arc<CachedSftp>, String> {
    let jumps = {
        let conn = db_state.db.lock().map_err(|_| "数据库繁忙".to_string())?;
        resolve_jump_hosts(&conn, host, None)?
    };

    let method = host.auth_method.clone();
    let password = if method == "password" {
        match secrets::get(&host.id)? {
            Some(password) => Some(password),
            None => {
                return Err("没有保存该主机的密码，请先在终端连接并保存凭据".into());
            }
        }
    } else {
        None
    };

    let chain =
        match connect_host_chain(db_state, host, &jumps, &method, password, None, None).await {
            Ok(chain) => chain,
            Err(failure) => {
                let message = failure
                    .message
                    .unwrap_or_else(|| "SFTP 连接失败".to_string());
                return Err(match failure.host_key {
                    Some(key) => format!(
                        "{message}。主机指纹：{} {}，请先在终端连接并信任该指纹",
                        key.key_type, key.fingerprint
                    ),
                    None => message,
                });
            }
        };

    Ok(Arc::new(CachedSftp {
        target: Arc::new(chain.target),
        _jumps: chain.jumps.into_iter().map(Arc::new).collect(),
    }))
}

pub async fn open_sftp_session(
    db_state: &DbState,
    host_id: &str,
) -> Result<SftpConnection, String> {
    let numeric_id = host_id
        .parse::<i64>()
        .map_err(|_| "无效的主机 id".to_string())?;

    let host = {
        let conn = db_state.db.lock().map_err(|_| "数据库繁忙".to_string())?;
        db::get(&conn, numeric_id)?.ok_or_else(|| "主机不存在".to_string())?
    };
    let (host, chain_ids) = {
        let conn = db_state.db.lock().map_err(|_| "数据库繁忙".to_string())?;
        let jumps = resolve_jump_hosts(&conn, &host, None)?;
        let chain_ids = jumps
            .iter()
            .map(|jump| jump.id.clone())
            .collect::<Vec<_>>()
            .join(">");
        (host, chain_ids)
    };

    let key = format!(
        "{}|{}|{}|{}|{}",
        host.id, host.ip, host.port, host.auth_method, chain_ids
    );
    let cached = { sftp_handles().lock().await.get(&key).cloned() };
    let mut handles = match cached {
        Some(handles) => handles,
        None => {
            let handles = connect_sftp_handle(db_state, &host).await?;
            sftp_handles()
                .lock()
                .await
                .insert(key.clone(), handles.clone());
            handles
        }
    };

    let mut channel = handles.target.channel_open_session().await;
    if channel.is_err() {
        sftp_handles().lock().await.remove(&key);
        handles = connect_sftp_handle(db_state, &host).await?;
        sftp_handles()
            .lock()
            .await
            .insert(key.clone(), handles.clone());
        channel = handles.target.channel_open_session().await;
    }
    let channel = channel.map_err(|error| format!("打开 SFTP 会话失败：{error}"))?;
    channel
        .request_subsystem(false, "sftp")
        .await
        .map_err(|error| format!("启动 SFTP 子系统失败：{error}"))?;
    let sftp = SftpSession::new(channel.into_stream())
        .await
        .map_err(|error| format!("SFTP 握手失败：{error}"))?;

    Ok(SftpConnection {
        sftp,
        _handles: handles,
    })
}

/// Run a non-interactive command on a saved host and return stdout.
/// The SSH session is closed as soon as the command exits.
pub(crate) async fn exec_on_host(
    db_state: &DbState,
    host_id: &str,
    command: &str,
    timeout: Duration,
) -> Result<String, String> {
    let numeric_id = host_id
        .parse::<i64>()
        .map_err(|_| "无效的主机 id".to_string())?;

    let host = {
        let conn = db_state.db.lock().map_err(|_| "数据库繁忙".to_string())?;
        db::get(&conn, numeric_id)?.ok_or_else(|| "主机不存在".to_string())?
    };
    let jumps = {
        let conn = db_state.db.lock().map_err(|_| "数据库繁忙".to_string())?;
        resolve_jump_hosts(&conn, &host, None)?
    };
    let method = host.auth_method.clone();
    let password = if method == "password" {
        Some(
            secrets::get(&host.id)?
                .ok_or_else(|| "没有保存该主机的密码，请先在终端连接并保存凭据".to_string())?,
        )
    } else {
        None
    };
    let cache_key = format!(
        "{}|{}|{}",
        host.id,
        jumps
            .iter()
            .map(|j| j.id.as_str())
            .collect::<Vec<_>>()
            .join(","),
        method
    );
    let cached = {
        let map = exec_handles().lock().await;
        map.get(&cache_key).cloned()
    };
    let session = match cached {
        Some(entry) => entry.target.clone(),
        None => {
            let chain =
                match connect_host_chain(db_state, &host, &jumps, &method, password, None, None)
                    .await
                {
                    Ok(chain) => chain,
                    Err(failure) => {
                        let message = failure
                            .message
                            .unwrap_or_else(|| "SSH 连接失败".to_string());
                        return Err(match failure.host_key {
                            Some(key) => format!(
                                "{message}。主机指纹：{} {}，请先在终端连接并信任该指纹",
                                key.key_type, key.fingerprint
                            ),
                            None => message,
                        });
                    }
                };
            let target = Arc::new(chain.target);
            let jumps = chain.jumps.into_iter().map(Arc::new).collect::<Vec<_>>();
            let entry = Arc::new(CachedExec {
                target: target.clone(),
                _jumps: jumps,
            });
            exec_handles().lock().await.insert(cache_key.clone(), entry);
            target
        }
    };

    let mut channel = session
        .channel_open_session()
        .await
        .map_err(|error| format!("打开 SSH 会话失败：{error}"))?;
    channel
        .exec(true, command)
        .await
        .map_err(|error| format!("执行远程命令失败：{error}"))?;

    let collect = async {
        let mut stdout = Vec::new();
        let mut stderr = Vec::new();
        let mut code = None;
        while let Some(message) = channel.wait().await {
            match message {
                ChannelMsg::Data { data } => {
                    if stdout.len() < 4 * 1024 * 1024 {
                        stdout.extend_from_slice(&data);
                    }
                }
                ChannelMsg::ExtendedData { data, ext } => {
                    if ext == 1 && stderr.len() < 1024 * 1024 {
                        stderr.extend_from_slice(&data);
                    }
                }
                ChannelMsg::ExitStatus { exit_status } => code = Some(exit_status),
                ChannelMsg::Eof | ChannelMsg::Close => {}
                _ => {}
            }
        }
        (stdout, stderr, code)
    };

    let (stdout, stderr, code) = tokio::time::timeout(timeout, collect)
        .await
        .map_err(|_| "远程命令超时".to_string())?;
    let out = String::from_utf8_lossy(&stdout).trim().to_string();
    let err = String::from_utf8_lossy(&stderr).trim().to_string();
    if code.unwrap_or(0) != 0 {
        return Err(if !err.is_empty() {
            err
        } else if !out.is_empty() {
            out
        } else {
            format!("远程命令退出码 {}", code.unwrap_or(255))
        });
    }
    Ok(out)
}

fn os_key(text: &str) -> &'static str {
    let lower = text.to_lowercase();
    if lower.trim().is_empty() {
        return "";
    }
    if lower.contains("windows") || lower.contains("microsoft") {
        "windows"
    } else if lower.contains("id=ubuntu") {
        "ubuntu"
    } else if lower.contains("id=debian") {
        "debian"
    } else if lower.contains("id=rocky") || lower.contains("rocky") {
        "rocky"
    } else if lower.contains("id=almalinux")
        || lower.contains("almalinux")
        || lower.contains("id=alma")
    {
        "alma"
    } else if lower.contains("openeuler") || lower.contains("open euler") {
        "openeuler"
    } else if lower.contains("id=opencloudos") || lower.contains("opencloudos") {
        "opencloudos"
    } else if lower.contains("id=tencentos")
        || lower.contains("tencentos")
        || lower.contains("tlinux")
    {
        "tencentos"
    } else if lower.contains("id=deepin") || lower.contains("deepin") {
        "deepin"
    } else if lower.contains("id=fedora") {
        "fedora"
    } else if lower.contains("id=opensuse") || lower.contains("opensuse") {
        "opensuse"
    } else if lower.contains("id=sles") || lower.contains("sles") || lower.contains("suse") {
        "suse"
    } else if lower.contains("id=ol") || lower.contains("oracle") {
        "oracle"
    } else if lower.contains("id=arch")
        || lower.contains("arch linux")
        || lower.contains("archlinux")
    {
        "archlinux"
    } else if lower.contains("id=gentoo") || lower.contains("gentoo") {
        "gentoo"
    } else if lower.contains("id=nixos") || lower.contains("nixos") {
        "nixos"
    } else if lower.contains("id=freebsd") || lower.contains("freebsd") {
        "freebsd"
    } else if lower.contains("id=openwrt") || lower.contains("openwrt") {
        "openwrt"
    } else if lower.contains("id=centos")
        || lower.contains("id=rhel")
        || lower.contains("centos")
        || lower.contains("red hat")
    {
        "centos"
    } else if lower.contains("id=raspbian") || lower.contains("raspberry") {
        "raspberrypi"
    } else if lower.contains("id=alpine") || lower.contains("alpine") {
        "alpine"
    } else {
        "linux"
    }
}

async fn exec_on_client(
    client: &client::Handle<ClientHandler>,
    command: &str,
    timeout: Duration,
) -> Result<String, String> {
    let mut channel = client
        .channel_open_session()
        .await
        .map_err(|error| format!("打开 SSH 会话失败：{error}"))?;
    channel
        .exec(true, command)
        .await
        .map_err(|error| format!("执行远程命令失败：{error}"))?;

    let collect = async {
        let mut stdout = Vec::new();
        while let Some(message) = channel.wait().await {
            match message {
                ChannelMsg::Data { data } => {
                    if stdout.len() < 1024 * 1024 {
                        stdout.extend_from_slice(&data);
                    }
                }
                ChannelMsg::Eof | ChannelMsg::Close | ChannelMsg::ExitStatus { .. } => break,
                _ => {}
            }
        }
        String::from_utf8_lossy(&stdout).into_owned()
    };
    tokio::time::timeout(timeout, collect)
        .await
        .map_err(|_| "执行远程命令超时".to_string())
}

async fn detect_os_over_client(client: &client::Handle<ClientHandler>) -> String {
    let out = exec_on_client(
        client,
        "cat /etc/os-release 2>/dev/null",
        Duration::from_secs(6),
    )
    .await
    .unwrap_or_default();
    let mut os = os_key(&out);
    if os.is_empty() || os == "linux" {
        if let Ok(win) = exec_on_client(client, "cmd /c ver", Duration::from_secs(6)).await {
            if os_key(&win) == "windows" {
                os = "windows";
            }
        }
    }
    os.to_string()
}

#[tauri::command]
pub async fn detect_host_os(
    db_state: tauri::State<'_, crate::host_commands::DbState>,
    host_id: String,
) -> Result<String, String> {
    let out = exec_on_host(
        db_state.inner(),
        &host_id,
        "cat /etc/os-release 2>/dev/null",
        Duration::from_secs(10),
    )
    .await;
    let mut os = match out {
        Ok(text) => os_key(&text),
        Err(_) => "",
    };
    // Windows OpenSSH has no /etc/os-release and its default shell is cmd/PowerShell.
    // Only probe Windows when Linux detection did not produce a specific distro.
    if os.is_empty() || os == "linux" {
        if let Ok(win) = exec_on_host(
            db_state.inner(),
            &host_id,
            "cmd /c ver",
            Duration::from_secs(8),
        )
        .await
        {
            if os_key(&win) == "windows" {
                os = "windows";
            }
        }
    }
    if os.is_empty() {
        return Ok(String::new());
    }
    let numeric_id = host_id
        .parse::<i64>()
        .map_err(|_| "无效的主机 id".to_string())?;
    let conn = db_state.db.lock().map_err(|_| "数据库繁忙".to_string())?;
    db::set_host_os(&conn, numeric_id, os)?;
    Ok(os.to_string())
}

#[cfg(test)]
mod tests {
    use super::os_key;

    #[test]
    fn identifies_centos_family() {
        assert_eq!(os_key("ID=\"centos\"\nID_LIKE=\"rhel fedora\"\n"), "centos");
        assert_eq!(os_key("ID=rocky\n"), "rocky");
        assert_eq!(os_key("ID=almalinux\nID_LIKE=\"rhel fedora\"\n"), "alma");
        assert_eq!(
            os_key("ID=openEuler\nID_LIKE=\"rhel fedora\"\n"),
            "openeuler"
        );
        assert_eq!(os_key("ID=opencloudos\n"), "opencloudos");
        assert_eq!(os_key("ID=tencentos\n"), "tencentos");
        assert_eq!(os_key("ID=arch\n"), "archlinux");
        assert_eq!(os_key("ID=someunknown\n"), "linux");
        assert_eq!(
            os_key("Microsoft Windows [Version 10.0.20348.2849]"),
            "windows"
        );
        assert_eq!(os_key(""), "");
    }

    #[test]
    fn identifies_ubuntu_and_debian() {
        assert_eq!(os_key("ID=ubuntu\nID_LIKE=debian\n"), "ubuntu");
        assert_eq!(os_key("ID=debian\n"), "debian");
    }
}

#[tauri::command]
pub async fn ssh_test(
    _db_state: tauri::State<'_, crate::host_commands::DbState>,
    host_id: Option<String>,
    host: String,
    port: u16,
    user: String,
    auth_method: String,
    password: Option<String>,
    key_path: Option<String>,
    passphrase: Option<String>,
) -> Result<String, String> {
    if host.trim().is_empty() || user.trim().is_empty() {
        return Err("请填写地址和用户名".into());
    }
    let method = if auth_method.is_empty() {
        "password".to_string()
    } else {
        auth_method
    };
    if !["password", "key", "agent"].contains(&method.as_str()) {
        return Err("未知的认证方式".into());
    }
    if port == 0 {
        return Err("端口必须在 1-65535 之间".into());
    }
    let started = std::time::Instant::now();
    logging::log(
        "INFO",
        format!("测试连接：{user}@{}:{port}（{method}）", host.trim()),
    );
    let host = db::HostDto {
        id: "0".into(),
        name: "connection-test".into(),
        ip: host.trim().to_string(),
        port,
        user: user.trim().to_string(),
        protocol: "ssh".into(),
        auth_method: method.clone(),
        key_path: key_path.unwrap_or_default().trim().to_string(),
        jump_host_id: String::new(),
        group: String::new(),
        tags: String::new(),
        tag: String::new(),
        note: String::new(),
        os: String::new(),
        status: "idle".into(),
        lat: 0,
        key: String::new(),
        updated_at: String::new(),
        last_connected_at: String::new(),
        has_secret: false,
    };
    // Probe the host key first, then reconnect accepting that key. This tests
    // connectivity and credentials without persisting an unconfirmed fingerprint.
    let session = match connect_tcp(&host, HashMap::new(), "").await {
        Ok(session) => session,
        Err(failure) => {
            let key = failure
                .host_key
                .ok_or_else(|| failure.message.unwrap_or_else(|| "SSH 连接失败".into()))?;
            let mut known = HashMap::new();
            known.insert(key.key_type.clone(), key.fingerprint.clone());
            connect_tcp(&host, known, "")
                .await
                .map_err(|failure| failure.message.unwrap_or_else(|| "SSH 连接失败".into()))?
        }
    };
    let password = password.filter(|value| !value.is_empty()).or_else(|| {
        host_id
            .as_deref()
            .and_then(|id| crate::secrets::get(id).ok().flatten())
    });
    let (session, ok) = authenticate_handle(session, &host, &method, password, passphrase).await?;
    let _ = session
        .disconnect(Disconnect::ByApplication, "", "en")
        .await;
    if ok {
        logging::ok(format!("连接测试成功：{user}@{}:{port}", host.ip));
        Ok(format!("连接成功 · {} ms", started.elapsed().as_millis()))
    } else {
        logging::warn(format!("连接测试认证失败：{user}@{}:{port}", host.ip));
        Err("认证失败，请检查凭据".into())
    }
}

#[tauri::command]
pub async fn ssh_connect(
    app: AppHandle,
    db_state: State<'_, DbState>,
    manager: State<'_, SshManager>,
    host_id: String,
    password: Option<String>,
    passphrase: Option<String>,
    auth_method: Option<String>,
    jump_host_id: Option<String>,
    cols: u32,
    rows: u32,
    shell: Option<String>,
) -> Result<SshConnectResult, String> {
    let numeric_id = host_id
        .parse::<i64>()
        .map_err(|_| "无效的主机 id".to_string())?;

    let (host, jumps) = {
        let conn = db_state.db.lock().map_err(|_| "数据库繁忙".to_string())?;
        let host = db::get(&conn, numeric_id)?.ok_or_else(|| "主机不存在".to_string())?;
        let jumps = resolve_jump_hosts(&conn, &host, jump_host_id.as_deref())?;
        (host, jumps)
    };

    if host.protocol != "ssh" {
        return Ok(result(
            "error",
            None,
            None,
            Some(format!(
                "{} 协议暂未接入真实连接",
                host.protocol.to_uppercase()
            )),
        ));
    }
    let method = auth_method
        .filter(|value| !value.is_empty())
        .unwrap_or_else(|| host.auth_method.clone());
    if !matches!(method.as_str(), "password" | "key" | "agent") {
        return Ok(result("error", None, None, Some("不支持的认证方式".into())));
    }

    let password = password.filter(|value| !value.is_empty()).or_else(|| {
        if method == "password" {
            secrets::get(&host.id).ok().flatten()
        } else {
            None
        }
    });
    if method == "password" && password.is_none() {
        return Ok(result(
            "password_required",
            None,
            None,
            Some("请输入登录密码".into()),
        ));
    }

    let chain = match connect_host_chain(
        &db_state, &host, &jumps, &method, password, passphrase, None,
    )
    .await
    {
        Ok(chain) => chain,
        Err(failure) => {
            logging::warn(format!(
                "SSH 连接失败：{}（{}@{}:{}）{}",
                host.name,
                host.user,
                host.ip,
                host.port,
                failure
                    .message
                    .as_deref()
                    .map(|m| format!(" · {m}"))
                    .unwrap_or_default()
            ));
            return Ok(failure);
        }
    };
    let target_session = chain.target;
    let jump_sessions = chain.jumps;

    // Detect the remote OS on the same authenticated connection. This also
    // fixes Windows/unknown icons when no password was stored for later probes.
    let detected_os = detect_os_over_client(&target_session).await;
    if let Ok(numeric_id) = host.id.parse::<i64>() {
        if let Ok(conn) = db_state.db.lock() {
            let _ = db::mark_connected(&conn, numeric_id);
            if !detected_os.is_empty() {
                let _ = db::set_host_os(&conn, numeric_id, &detected_os);
            }
        }
    }

    let channel = target_session
        .channel_open_session()
        .await
        .map_err(|error| format!("打开会话失败：{error}"))?;
    channel
        .request_pty(
            false,
            "xterm-256color",
            cols.max(20),
            rows.max(5),
            0,
            0,
            &[],
        )
        .await
        .map_err(|error| format!("申请终端失败：{error}"))?;
    let requested_shell = shell
        .as_deref()
        .filter(|name| matches!(*name, "zsh" | "bash" | "fish"))
        .filter(|_| detected_os != "windows");
    if let Some(name) = requested_shell {
        let command = format!(
            "/bin/sh -c 'command -v {name} >/dev/null 2>&1 && exec {name} -l; exec \"${{SHELL:-/bin/sh}}\" -l'"
        );
        if channel.exec(false, command).await.is_err() {
            channel
                .request_shell(false)
                .await
                .map_err(|error| format!("启动 shell 失败：{error}"))?;
        }
    } else {
        channel
            .request_shell(false)
            .await
            .map_err(|error| format!("启动 shell 失败：{error}"))?;
    }

    let session_id = format!("{}~{}", host.id, uuid::Uuid::new_v4().simple());
    logging::ok(format!(
        "SSH 已连接：{}（{}@{}:{}，认证：{method}{}）",
        host.name,
        host.user,
        host.ip,
        host.port,
        if jump_sessions.is_empty() {
            ""
        } else {
            "，经跳板机"
        }
    ));
    let (tx, mut rx) = mpsc::unbounded_channel::<Command>();
    manager
        .sessions
        .lock()
        .map_err(|_| "会话管理器繁忙".to_string())?
        .insert(session_id.clone(), tx);
    let (mut read_half, write_half) = channel.split();

    let read_session_id = session_id.clone();
    let read_manager = manager.inner().sessions.clone();
    let read_app = app.clone();
    tauri::async_runtime::spawn(async move {
        let target_session = target_session;
        let jump_sessions = jump_sessions;
        loop {
            match read_half.wait().await {
                Some(ChannelMsg::Data { data }) => {
                    let _ = read_app.emit(
                        "ssh://data",
                        SshDataEvent {
                            session_id: read_session_id.clone(),
                            data: String::from_utf8_lossy(&data).into_owned(),
                        },
                    );
                }
                Some(ChannelMsg::ExtendedData { data, .. }) => {
                    let _ = read_app.emit(
                        "ssh://data",
                        SshDataEvent {
                            session_id: read_session_id.clone(),
                            data: String::from_utf8_lossy(&data).into_owned(),
                        },
                    );
                }
                Some(ChannelMsg::Eof) => {
                    break;
                }
                Some(ChannelMsg::Close) => {
                    break;
                }
                Some(ChannelMsg::ExitStatus { .. }) => {
                    break;
                }
                None => {
                    break;
                }
                _ => {}
            }
        }
        let _ = target_session
            .disconnect(Disconnect::ByApplication, "", "en")
            .await;
        for jump in jump_sessions {
            let _ = jump.disconnect(Disconnect::ByApplication, "", "en").await;
        }
        if let Ok(mut sessions) = read_manager.lock() {
            sessions.remove(&read_session_id);
        }
        let _ = read_app.emit(
            "ssh://status",
            SshStatusEvent {
                session_id: read_session_id,
                status: "closed".into(),
                message: None,
            },
        );
    });

    let write_app = app.clone();
    let write_session_id = session_id.clone();
    tauri::async_runtime::spawn(async move {
        while let Some(command) = rx.recv().await {
            match command {
                Command::Write(data) => {
                    if let Err(error) = write_half.data(data.as_bytes()).await {
                        logging::error(format!("SSH 写入失败（{write_session_id}）：{error}"));
                        let _ = write_app.emit(
                            "ssh://status",
                            SshStatusEvent {
                                session_id: write_session_id.clone(),
                                status: "error".into(),
                                message: Some(error.to_string()),
                            },
                        );
                        break;
                    }
                }
                Command::Resize(cols, rows) => {
                    let _ = write_half
                        .window_change(cols.max(20), rows.max(5), 0, 0)
                        .await;
                }
                Command::Close => {
                    let _ = write_half.eof().await;
                    let _ = write_half.close().await;
                    break;
                }
            }
        }
    });

    Ok(result("connected", Some(session_id), None, None))
}

#[tauri::command]
pub fn ssh_write(
    manager: State<'_, SshManager>,
    session_id: String,
    data: String,
) -> Result<(), String> {
    let sessions = manager
        .sessions
        .lock()
        .map_err(|_| "会话管理器繁忙".to_string())?;
    let sender = sessions
        .get(&session_id)
        .ok_or_else(|| "会话已断开".to_string())?;
    sender
        .send(Command::Write(data))
        .map_err(|_| "会话已断开".to_string())
}

#[tauri::command]
pub fn ssh_resize(
    manager: State<'_, SshManager>,
    session_id: String,
    cols: u32,
    rows: u32,
) -> Result<(), String> {
    let sessions = manager
        .sessions
        .lock()
        .map_err(|_| "会话管理器繁忙".to_string())?;
    let sender = sessions
        .get(&session_id)
        .ok_or_else(|| "会话已断开".to_string())?;
    sender
        .send(Command::Resize(cols, rows))
        .map_err(|_| "会话已断开".to_string())
}

#[tauri::command]
pub fn ssh_disconnect(manager: State<'_, SshManager>, session_id: String) -> Result<(), String> {
    let sessions = manager
        .sessions
        .lock()
        .map_err(|_| "会话管理器繁忙".to_string())?;
    if let Some(sender) = sessions.get(&session_id) {
        let _ = sender.send(Command::Close);
        logging::log("INFO", format!("请求断开 SSH 会话：{session_id}"));
    }
    Ok(())
}

#[tauri::command]
pub fn ssh_trust_host_key(
    db_state: State<'_, DbState>,
    host_id: String,
    key_type: String,
    fingerprint: String,
    public_key: String,
) -> Result<(), String> {
    let numeric_id = host_id
        .parse::<i64>()
        .map_err(|_| "无效的主机 id".to_string())?;
    let conn = db_state.db.lock().map_err(|_| "数据库繁忙".to_string())?;
    let host = db::get(&conn, numeric_id)?.ok_or_else(|| "主机不存在".to_string())?;
    if key_type.trim().is_empty() || fingerprint.trim().is_empty() {
        return Err("主机指纹无效".into());
    }
    db::trust_host_key(
        &conn,
        &host.ip,
        host.port,
        &key_type,
        &fingerprint,
        &public_key,
    )?;
    logging::ok(format!("已信任主机指纹：{}（{}）", host.name, key_type));
    Ok(())
}
