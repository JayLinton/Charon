use aes_gcm::aead::{Aead, KeyInit};
use aes_gcm::{Aes256Gcm, Nonce};
use argon2::{Algorithm, Argon2, Params, Version};
use rand::rngs::OsRng;
use rand::RngCore;
use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use std::path::PathBuf;

use crate::db::{self, HostDto, KnownHost};
use crate::host_commands::DbState;
use crate::secrets;

const MAGIC: &[u8; 7] = b"CHARON1";
const WEBDAV_SETTING: &str = "sync_webdav";
const WEBDAV_SECRET: &str = "sync:webdav";

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncHost {
    #[serde(default)]
    pub id: Option<i64>,
    pub name: String,
    pub host: String,
    pub port: u16,
    pub username: String,
    pub protocol: String,
    pub auth_method: String,
    pub group: String,
    pub tags: String,
    pub note: String,
    pub os: String,
    pub status: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Vault {
    version: u32,
    exported_at: String,
    hosts: Vec<SyncHost>,
    known_hosts: Vec<KnownHost>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncConflict {
    pub host_id: i64,
    pub host_name: String,
    pub local: SyncHost,
    pub remote: SyncHost,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncImportResult {
    pub imported: usize,
    pub updated: usize,
    pub known_hosts: usize,
    pub path: String,
    #[serde(default)]
    pub conflicts: Vec<SyncConflict>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WebdavConfig {
    pub url: String,
    pub username: String,
    pub path: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WebdavStatus {
    pub configured: bool,
    pub url: String,
    pub username: String,
    pub path: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WebdavTestResult {
    pub status: u16,
    pub exists: bool,
}

fn now_iso() -> String {
    use std::time::{SystemTime, UNIX_EPOCH};
    let secs = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    format!("{}", secs)
}

fn from_dto(host: &HostDto) -> SyncHost {
    SyncHost {
        id: host.id.parse().ok(),
        name: host.name.clone(),
        host: host.ip.clone(),
        port: host.port,
        username: host.user.clone(),
        protocol: host.protocol.clone(),
        auth_method: host.auth_method.clone(),
        group: host.group.clone(),
        tags: host.tags.clone(),
        note: host.note.clone(),
        os: host.os.clone(),
        status: host.status.clone(),
    }
}

fn build_vault(conn: &Connection) -> Result<Vault, String> {
    let hosts = db::list(conn)?.iter().map(from_dto).collect::<Vec<_>>();
    let known_hosts = db::list_known_hosts(conn)?;
    Ok(Vault {
        version: 1,
        exported_at: now_iso(),
        hosts,
        known_hosts,
    })
}

fn derive_key(password: &str, salt: &[u8]) -> Result<[u8; 32], String> {
    let params = Params::new(65536, 3, 1, Some(32)).map_err(|e| e.to_string())?;
    let argon = Argon2::new(Algorithm::Argon2id, Version::V0x13, params);
    let mut key = [0u8; 32];
    argon
        .hash_password_into(password.as_bytes(), salt, &mut key)
        .map_err(|e| e.to_string())?;
    Ok(key)
}

fn encrypt_vault(vault: &Vault, password: &str) -> Result<Vec<u8>, String> {
    if password.chars().count() < 6 {
        return Err("备份密码至少需要 6 个字符".into());
    }
    let json = serde_json::to_vec(vault).map_err(|e| e.to_string())?;
    let mut salt = [0u8; 16];
    let mut nonce = [0u8; 12];
    OsRng.fill_bytes(&mut salt);
    OsRng.fill_bytes(&mut nonce);
    let key = derive_key(password, &salt)?;
    let cipher = Aes256Gcm::new_from_slice(&key).map_err(|e| e.to_string())?;
    let ciphertext = cipher
        .encrypt(Nonce::from_slice(&nonce), json.as_slice())
        .map_err(|_| "加密备份失败".to_string())?;
    let mut out = Vec::with_capacity(MAGIC.len() + 16 + 12 + ciphertext.len());
    out.extend_from_slice(MAGIC);
    out.extend_from_slice(&salt);
    out.extend_from_slice(&nonce);
    out.extend_from_slice(&ciphertext);
    Ok(out)
}

fn decrypt_vault(data: &[u8], password: &str) -> Result<Vault, String> {
    if data.len() < MAGIC.len() + 16 + 12 + 16 || &data[..MAGIC.len()] != MAGIC {
        return Err("不是有效的 Charon 加密备份".into());
    }
    let salt = &data[MAGIC.len()..MAGIC.len() + 16];
    let nonce = &data[MAGIC.len() + 16..MAGIC.len() + 28];
    let ciphertext = &data[MAGIC.len() + 28..];
    let key = derive_key(password, salt)?;
    let cipher = Aes256Gcm::new_from_slice(&key).map_err(|e| e.to_string())?;
    let plain = cipher
        .decrypt(Nonce::from_slice(nonce), ciphertext)
        .map_err(|_| "密码错误，或备份文件已损坏".to_string())?;
    serde_json::from_slice(&plain).map_err(|e| format!("备份内容无法解析：{e}"))
}

fn sync_field<'a>(host: &'a SyncHost, field: &str) -> &'a str {
    match field {
        "name" => &host.name,
        "protocol" => &host.protocol,
        "auth_method" => &host.auth_method,
        "group" => &host.group,
        "tags" => &host.tags,
        "note" => &host.note,
        "os" => &host.os,
        "status" => &host.status,
        _ => "",
    }
}

const SYNC_FIELDS: [&str; 8] = [
    "name",
    "protocol",
    "auth_method",
    "group",
    "tags",
    "note",
    "os",
    "status",
];

fn changed_fields(local: &SyncHost, remote: &SyncHost) -> Vec<&'static str> {
    SYNC_FIELDS
        .iter()
        .copied()
        .filter(|field| sync_field(local, field) != sync_field(remote, field))
        .collect()
}

fn merge_vault(
    conn: &mut Connection,
    vault: &Vault,
    strategy: &str,
    choices: Option<&std::collections::HashMap<String, std::collections::HashMap<String, String>>>,
) -> Result<SyncImportResult, String> {
    let strategy = if strategy.trim().is_empty() {
        "keep_local"
    } else {
        strategy.trim()
    };
    if !["keep_local", "remote", "merge"].contains(&strategy) {
        return Err("未知的导入策略".into());
    }
    let mut imported = 0usize;
    let mut updated = 0usize;
    let mut conflicts = Vec::new();
    for host in &vault.hosts {
        if host.name.trim().is_empty()
            || host.host.trim().is_empty()
            || host.username.trim().is_empty()
        {
            continue;
        }
        let by_id = host
            .id
            .and_then(|id| db::get(conn, id).ok().flatten())
            .and_then(|row| row.id.parse::<i64>().ok());
        let existing = by_id.or_else(|| {
            conn.query_row(
                "SELECT id FROM hosts WHERE name=?1 AND host=?2 AND port=?3 AND username=?4 LIMIT 1",
                rusqlite::params![host.name, host.host, host.port, host.username],
                |row| row.get::<_, i64>(0),
            )
            .ok()
        });
        if let Some(id) = existing {
            let current = db::get(conn, id)?.ok_or_else(|| "主机不存在".to_string())?;
            let local = from_dto(&current);
            let conflicts_for_host = changed_fields(&local, host);
            let choice = choices.and_then(|all| all.get(&id.to_string()));
            if strategy == "merge" && choice.is_none() && !conflicts_for_host.is_empty() {
                conflicts.push(SyncConflict {
                    host_id: id,
                    host_name: local.name.clone(),
                    local,
                    remote: host.clone(),
                });
                continue;
            }
            if strategy == "keep_local" {
                continue;
            }
            let pick = |field: &str| -> String {
                if strategy == "remote" {
                    return sync_field(host, field).to_string();
                }
                let use_remote = choice
                    .and_then(|c| c.get(field))
                    .map(|v| v == "remote")
                    .unwrap_or(false);
                if use_remote {
                    sync_field(host, field).to_string()
                } else {
                    sync_field(&local, field).to_string()
                }
            };
            conn.execute(
                "UPDATE hosts SET name=?2, protocol=?3, auth_method=?4, group_name=?5, tags=?6, note=?7, os=?8, status=?9 WHERE id=?1",
                rusqlite::params![
                    id,
                    pick("name"),
                    pick("protocol"),
                    pick("auth_method"),
                    pick("group"),
                    pick("tags"),
                    pick("note"),
                    pick("os"),
                    pick("status")
                ],
            )
            .map_err(|e| e.to_string())?;
            updated += 1;
        } else {
            let sort: i64 = conn
                .query_row("SELECT COALESCE(MAX(sort),0)+1 FROM hosts", [], |row| {
                    row.get(0)
                })
                .map_err(|e| e.to_string())?;
            conn.execute(
                "INSERT INTO hosts(name,host,port,username,protocol,auth_method,group_name,tags,note,os,status,sort,jump_host_id,key_path)
                 VALUES(?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,0,'')",
                rusqlite::params![
                    host.name,
                    host.host,
                    host.port,
                    host.username,
                    host.protocol,
                    host.auth_method,
                    host.group,
                    host.tags,
                    host.note,
                    host.os,
                    host.status,
                    sort
                ],
            )
            .map_err(|e| e.to_string())?;
            imported += 1;
        }
    }
    for key in &vault.known_hosts {
        db::trust_host_key(
            conn,
            &key.host,
            key.port,
            &key.key_type,
            &key.fingerprint,
            &key.public_key,
        )?;
    }
    Ok(SyncImportResult {
        imported,
        updated,
        known_hosts: vault.known_hosts.len(),
        path: String::new(),
        conflicts,
    })
}

fn read_file(path: &str) -> Result<Vec<u8>, String> {
    std::fs::read(path).map_err(|e| format!("无法读取备份文件：{e}"))
}

fn save_file(path: &PathBuf, data: &[u8]) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    std::fs::write(path, data).map_err(|e| format!("无法写入备份文件：{e}"))
}

fn pick_save(app: &tauri::AppHandle, default_name: &str) -> Result<PathBuf, String> {
    use tauri_plugin_dialog::DialogExt;
    let picked = app
        .dialog()
        .file()
        .set_file_name(default_name)
        .add_filter("Charon 加密备份", &["charon"])
        .blocking_save_file();
    picked
        .and_then(|p| p.into_path().ok())
        .ok_or_else(|| "已取消保存".to_string())
}

fn pick_open(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    use tauri_plugin_dialog::DialogExt;
    let picked = app
        .dialog()
        .file()
        .add_filter("Charon 加密备份", &["charon"])
        .add_filter("所有文件", &["*"])
        .blocking_pick_file();
    picked
        .and_then(|p| p.into_path().ok())
        .ok_or_else(|| "已取消选择".to_string())
}

#[tauri::command]
pub async fn sync_export(
    app: tauri::AppHandle,
    state: tauri::State<'_, DbState>,
    password: String,
    path: Option<String>,
) -> Result<String, String> {
    let data = {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        let vault = build_vault(&conn)?;
        encrypt_vault(&vault, &password)?
    };
    let target = if let Some(p) = path.filter(|p| !p.trim().is_empty()) {
        PathBuf::from(p)
    } else if let Ok(p) = std::env::var("CHARON_TEST_SYNC_EXPORT") {
        if p.trim().is_empty() {
            pick_save(&app, "charon-vault.charon")?
        } else {
            PathBuf::from(p)
        }
    } else {
        pick_save(&app, "charon-vault.charon")?
    };
    save_file(&target, &data)?;
    Ok(target.to_string_lossy().to_string())
}

#[tauri::command]
pub async fn sync_import(
    app: tauri::AppHandle,
    state: tauri::State<'_, DbState>,
    password: String,
    path: Option<String>,
    strategy: Option<String>,
    choices: Option<std::collections::HashMap<String, std::collections::HashMap<String, String>>>,
) -> Result<SyncImportResult, String> {
    let target = if let Some(p) = path.filter(|p| !p.trim().is_empty()) {
        PathBuf::from(p)
    } else if let Ok(p) = std::env::var("CHARON_TEST_SYNC_IMPORT") {
        if p.trim().is_empty() {
            pick_open(&app)?
        } else {
            PathBuf::from(p)
        }
    } else {
        pick_open(&app)?
    };
    let vault = decrypt_vault(&read_file(&target.to_string_lossy())?, &password)?;
    let mut conn = state.db.lock().map_err(|e| e.to_string())?;
    let mut result = merge_vault(
        &mut conn,
        &vault,
        strategy.as_deref().unwrap_or("keep_local"),
        choices.as_ref(),
    )?;
    result.path = target.to_string_lossy().to_string();
    Ok(result)
}

fn webdav_config(conn: &Connection) -> Result<Option<WebdavConfig>, String> {
    match db::get_setting(conn, WEBDAV_SETTING)? {
        Some(raw) => serde_json::from_str(&raw)
            .map(Some)
            .map_err(|e| format!("WebDAV 配置损坏：{e}")),
        None => Ok(None),
    }
}

fn vault_url(config: &WebdavConfig) -> Result<String, String> {
    let url = reqwest::Url::parse(config.url.trim()).map_err(|_| "WebDAV 地址无效".to_string())?;
    let mut base = url.as_str().trim_end_matches('/').to_string();
    let path = if config.path.trim().is_empty() {
        "/charon/vault.charon"
    } else {
        config.path.trim()
    };
    base.push('/');
    base.push_str(path.trim_start_matches('/'));
    Ok(base)
}

async fn dav_request(
    method: reqwest::Method,
    config: &WebdavConfig,
    body: Option<Vec<u8>>,
) -> Result<reqwest::Response, String> {
    let password = secrets::get(WEBDAV_SECRET)?.ok_or_else(|| "未保存 WebDAV 密码".to_string())?;
    let url = vault_url(config)?;
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(30))
        .build()
        .map_err(|e| e.to_string())?;
    let mut req = client
        .request(method, url)
        .basic_auth(&config.username, Some(&password));
    if let Some(data) = body {
        req = req
            .header("Content-Type", "application/octet-stream")
            .body(data);
    }
    req.send()
        .await
        .map_err(|e| format!("WebDAV 请求失败：{e}"))
}

#[tauri::command]
pub async fn sync_webdav_save(
    state: tauri::State<'_, DbState>,
    url: String,
    username: String,
    password: Option<String>,
    path: String,
) -> Result<WebdavStatus, String> {
    let parsed = reqwest::Url::parse(url.trim()).map_err(|_| "WebDAV 地址无效".to_string())?;
    if parsed.scheme() != "https" && parsed.scheme() != "http" {
        return Err("WebDAV 地址必须以 http:// 或 https:// 开头".into());
    }
    let config = WebdavConfig {
        url: url.trim().trim_end_matches('/').to_string(),
        username: username.trim().to_string(),
        path: if path.trim().is_empty() {
            "/charon/vault.charon".into()
        } else {
            path.trim().to_string()
        },
    };
    {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        db::set_setting(
            &conn,
            WEBDAV_SETTING,
            &serde_json::to_string(&config).map_err(|e| e.to_string())?,
        )?;
    }
    if let Some(p) = password {
        if !p.is_empty() {
            secrets::set(WEBDAV_SECRET, &p)?;
        }
    }
    Ok(WebdavStatus {
        configured: true,
        url: config.url,
        username: config.username,
        path: config.path,
    })
}

#[tauri::command]
pub async fn sync_webdav_status(state: tauri::State<'_, DbState>) -> Result<WebdavStatus, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let config = webdav_config(&conn)?;
    Ok(match config {
        Some(c) => WebdavStatus {
            configured: true,
            url: c.url,
            username: c.username,
            path: c.path,
        },
        None => WebdavStatus {
            configured: false,
            url: String::new(),
            username: String::new(),
            path: "/charon/vault.charon".into(),
        },
    })
}

#[tauri::command]
pub async fn sync_webdav_test(
    state: tauri::State<'_, DbState>,
) -> Result<WebdavTestResult, String> {
    let config = {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        webdav_config(&conn)?.ok_or_else(|| "尚未配置 WebDAV".to_string())?
    };
    let response = dav_request(reqwest::Method::HEAD, &config, None).await?;
    let status = response.status();
    if status == reqwest::StatusCode::UNAUTHORIZED {
        return Err("WebDAV 认证失败，请检查用户名和密码".into());
    }
    Ok(WebdavTestResult {
        status: status.as_u16(),
        exists: status.is_success(),
    })
}

#[tauri::command]
pub async fn sync_webdav_upload(
    state: tauri::State<'_, DbState>,
    password: String,
) -> Result<String, String> {
    let (config, data) = {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        let config = webdav_config(&conn)?.ok_or_else(|| "尚未配置 WebDAV".to_string())?;
        let vault = build_vault(&conn)?;
        (config, encrypt_vault(&vault, &password)?)
    };
    let response = dav_request(reqwest::Method::PUT, &config, Some(data)).await?;
    if !response.status().is_success() {
        return Err(format!("WebDAV 上传失败：HTTP {}", response.status()));
    }
    Ok(vault_url(&config)?)
}

#[tauri::command]
pub async fn sync_webdav_download(
    state: tauri::State<'_, DbState>,
    password: String,
) -> Result<SyncImportResult, String> {
    let config = {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        webdav_config(&conn)?.ok_or_else(|| "尚未配置 WebDAV".to_string())?
    };
    let response = dav_request(reqwest::Method::GET, &config, None).await?;
    if !response.status().is_success() {
        return Err(format!("WebDAV 下载失败：HTTP {}", response.status()));
    }
    let bytes = response.bytes().await.map_err(|e| e.to_string())?;
    let vault = decrypt_vault(&bytes, &password)?;
    let mut conn = state.db.lock().map_err(|e| e.to_string())?;
    let mut result = merge_vault(&mut conn, &vault, "keep_local", None)?;
    result.path = vault_url(&config)?;
    Ok(result)
}

const GIST_SETTING: &str = "sync_gist";
const GIST_SECRET: &str = "sync:gist";
const GIST_DEFAULT_FILE: &str = "charon-vault.charon.b64";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct GistConfig {
    gist_id: String,
    filename: String,
    updated_at: String,
    url: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GistStatus {
    pub configured: bool,
    pub gist_id: String,
    pub filename: String,
    pub updated_at: String,
    pub url: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GistTestResult {
    pub login: String,
    pub gist_found: bool,
    pub updated_at: String,
}

fn gist_config(conn: &Connection) -> Result<Option<GistConfig>, String> {
    match db::get_setting(conn, GIST_SETTING)? {
        Some(raw) => serde_json::from_str(&raw)
            .map(Some)
            .map_err(|e| format!("Gist 配置损坏：{e}")),
        None => Ok(None),
    }
}

fn gist_status(config: Option<GistConfig>) -> Result<GistStatus, String> {
    let has_token = secrets::get(GIST_SECRET)?.is_some();
    Ok(match config {
        Some(c) => GistStatus {
            configured: has_token,
            gist_id: c.gist_id,
            filename: c.filename,
            updated_at: c.updated_at,
            url: c.url,
        },
        None => GistStatus {
            configured: false,
            gist_id: String::new(),
            filename: GIST_DEFAULT_FILE.into(),
            updated_at: String::new(),
            url: String::new(),
        },
    })
}

fn gist_api() -> String {
    std::env::var("CHARON_GIST_API")
        .ok()
        .filter(|v| !v.trim().is_empty())
        .unwrap_or_else(|| "https://api.github.com".into())
        .trim_end_matches('/')
        .to_string()
}

async fn gist_request(
    method: reqwest::Method,
    url: String,
    body: Option<serde_json::Value>,
) -> Result<reqwest::Response, String> {
    let token = secrets::get(GIST_SECRET)?.ok_or_else(|| "未保存 GitHub Token".to_string())?;
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(30))
        .user_agent("Charon/0.1")
        .build()
        .map_err(|e| e.to_string())?;
    let mut req = client
        .request(method, url)
        .bearer_auth(token)
        .header("Accept", "application/vnd.github+json")
        .header("X-GitHub-Api-Version", "2022-11-28");
    if let Some(value) = body {
        req = req.json(&value);
    }
    req.send()
        .await
        .map_err(|e| format!("GitHub Gist 请求失败：{e}"))
}

async fn gist_json(response: reqwest::Response) -> Result<serde_json::Value, String> {
    let status = response.status();
    let text = response.text().await.map_err(|e| e.to_string())?;
    if !status.is_success() {
        let message = serde_json::from_str::<serde_json::Value>(&text)
            .ok()
            .and_then(|v| {
                v.get("message")
                    .and_then(|m| m.as_str())
                    .map(str::to_string)
            })
            .unwrap_or_else(|| text.chars().take(180).collect());
        return Err(format!("GitHub Gist 返回 HTTP {status}：{message}"));
    }
    serde_json::from_str(&text).map_err(|e| format!("GitHub 返回内容无法解析：{e}"))
}

#[tauri::command]
pub async fn sync_gist_status(state: tauri::State<'_, DbState>) -> Result<GistStatus, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    gist_status(gist_config(&conn)?)
}

#[tauri::command]
pub async fn sync_gist_save(
    state: tauri::State<'_, DbState>,
    token: Option<String>,
    gist_id: String,
    filename: String,
) -> Result<GistStatus, String> {
    let gist_id = gist_id.trim().to_string();
    let filename = if filename.trim().is_empty() {
        GIST_DEFAULT_FILE.to_string()
    } else {
        filename.trim().to_string()
    };
    if !gist_id.is_empty() && !gist_id.chars().all(|c| c.is_ascii_hexdigit()) {
        return Err("Gist ID 格式不正确".into());
    }
    if let Some(t) = token {
        if !t.trim().is_empty() {
            secrets::set(GIST_SECRET, t.trim())?;
        }
    }
    let config = {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        let old = gist_config(&conn)?;
        let config = GistConfig {
            gist_id,
            filename,
            updated_at: old
                .as_ref()
                .map(|c| c.updated_at.clone())
                .unwrap_or_default(),
            url: old.as_ref().map(|c| c.url.clone()).unwrap_or_default(),
        };
        db::set_setting(
            &conn,
            GIST_SETTING,
            &serde_json::to_string(&config).map_err(|e| e.to_string())?,
        )?;
        config
    };
    gist_status(Some(config))
}

#[tauri::command]
pub async fn sync_gist_test(state: tauri::State<'_, DbState>) -> Result<GistTestResult, String> {
    let config = {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        gist_config(&conn)?
    };
    let user =
        gist_json(gist_request(reqwest::Method::GET, format!("{}/user", gist_api()), None).await?)
            .await?;
    let login = user
        .get("login")
        .and_then(|v| v.as_str())
        .unwrap_or("github-user")
        .to_string();
    let mut gist_found = false;
    let mut updated_at = String::new();
    if let Some(c) = &config {
        if !c.gist_id.is_empty() {
            let gist = gist_json(
                gist_request(
                    reqwest::Method::GET,
                    format!("{}/gists/{}", gist_api(), c.gist_id),
                    None,
                )
                .await?,
            )
            .await?;
            gist_found = true;
            updated_at = gist
                .get("updated_at")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string();
        }
    }
    Ok(GistTestResult {
        login,
        gist_found,
        updated_at,
    })
}

#[tauri::command]
pub async fn sync_gist_upload(
    state: tauri::State<'_, DbState>,
    password: String,
) -> Result<GistStatus, String> {
    let config = {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        gist_config(&conn)?
    };
    let filename = config
        .as_ref()
        .map(|c| c.filename.clone())
        .unwrap_or_else(|| GIST_DEFAULT_FILE.into());
    let data = {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        let vault = build_vault(&conn)?;
        encrypt_vault(&vault, &password)?
    };
    use base64::Engine as _;
    let content = base64::engine::general_purpose::STANDARD.encode(data);
    let files = serde_json::json!({ filename.clone(): { "content": content } });
    let body = serde_json::json!({
        "description": "Charon encrypted vault",
        "public": false,
        "files": files
    });
    let existing = config
        .as_ref()
        .map(|c| c.gist_id.clone())
        .filter(|id| !id.is_empty());
    let response = if let Some(id) = existing {
        let response = gist_request(
            reqwest::Method::PATCH,
            format!("{}/gists/{}", gist_api(), id),
            Some(body.clone()),
        )
        .await?;
        if response.status() == reqwest::StatusCode::NOT_FOUND {
            gist_request(
                reqwest::Method::POST,
                format!("{}/gists", gist_api()),
                Some(body),
            )
            .await?
        } else {
            response
        }
    } else {
        gist_request(
            reqwest::Method::POST,
            format!("{}/gists", gist_api()),
            Some(body),
        )
        .await?
    };
    let gist = gist_json(response).await?;
    let new_config = GistConfig {
        gist_id: gist
            .get("id")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string(),
        filename: filename.clone(),
        updated_at: gist
            .get("updated_at")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string(),
        url: gist
            .get("html_url")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string(),
    };
    if new_config.gist_id.is_empty() {
        return Err("GitHub 未返回 Gist ID".into());
    }
    {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        db::set_setting(
            &conn,
            GIST_SETTING,
            &serde_json::to_string(&new_config).map_err(|e| e.to_string())?,
        )?;
    }
    gist_status(Some(new_config))
}

#[tauri::command]
pub async fn sync_gist_download(
    state: tauri::State<'_, DbState>,
    password: String,
) -> Result<SyncImportResult, String> {
    let config = {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        gist_config(&conn)?.ok_or_else(|| "尚未配置 Gist".to_string())?
    };
    if config.gist_id.is_empty() {
        return Err("尚未配置 Gist ID".into());
    }
    let gist = gist_json(
        gist_request(
            reqwest::Method::GET,
            format!("{}/gists/{}", gist_api(), config.gist_id),
            None,
        )
        .await?,
    )
    .await?;
    let file = gist
        .get("files")
        .and_then(|v| v.as_object())
        .and_then(|files| {
            files
                .get(&config.filename)
                .or_else(|| files.values().next())
        })
        .ok_or_else(|| "Gist 中没有备份文件".to_string())?;
    if file
        .get("truncated")
        .and_then(|v| v.as_bool())
        .unwrap_or(false)
    {
        return Err("Gist 文件过大被截断，无法恢复".into());
    }
    let raw = file
        .get("content")
        .and_then(|v| v.as_str())
        .ok_or_else(|| "Gist 文件内容为空".to_string())?;
    use base64::Engine as _;
    let compact: String = raw.chars().filter(|c| !c.is_whitespace()).collect();
    let data = base64::engine::general_purpose::STANDARD
        .decode(compact.as_bytes())
        .map_err(|_| "Gist 文件不是有效的 Charon 备份".to_string())?;
    let vault = decrypt_vault(&data, &password)?;
    let mut conn = state.db.lock().map_err(|e| e.to_string())?;
    let mut result = merge_vault(&mut conn, &vault, "keep_local", None)?;
    result.path = gist
        .get("html_url")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();
    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn encrypt_roundtrip_and_reject_wrong_password() {
        let vault = Vault {
            version: 1,
            exported_at: "0".into(),
            hosts: vec![SyncHost {
                id: Some(1),
                name: "web".into(),
                host: "10.0.0.1".into(),
                port: 22,
                username: "root".into(),
                protocol: "ssh".into(),
                auth_method: "password".into(),
                group: "生产".into(),
                tags: "".into(),
                note: "".into(),
                os: "ubuntu".into(),
                status: "live".into(),
            }],
            known_hosts: vec![],
        };
        let data = encrypt_vault(&vault, "secret123").unwrap();
        let decoded = decrypt_vault(&data, "secret123").unwrap();
        assert_eq!(decoded.hosts[0].host, "10.0.0.1");
        assert!(decrypt_vault(&data, "wrongpass").is_err());
    }
}
