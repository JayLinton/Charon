use crate::db;
use crate::host_commands::DbState;
use crate::logging;
use crate::secrets;
use crate::ssh::{connect_host_chain, resolve_jump_hosts, ClientHandler};
use russh::{client, Disconnect};
use serde::Serialize;
use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Emitter, State};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::watch;
use tokio::task::JoinHandle;

#[derive(Default)]
pub struct ForwardManager {
    inner: Arc<Mutex<HashMap<i64, ForwardRuntime>>>,
}

struct ForwardRuntime {
    stop: watch::Sender<bool>,
    task: JoinHandle<()>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct ForwardStatus {
    id: String,
    status: String,
    message: Option<String>,
}

fn emit_status(app: &AppHandle, id: i64, status: &str, message: Option<String>) {
    let _ = app.emit(
        "forward://status",
        ForwardStatus {
            id: id.to_string(),
            status: status.into(),
            message,
        },
    );
}

fn connect_error(result: crate::ssh::SshConnectResult) -> String {
    result.message.unwrap_or_else(|| "SSH 连接失败".to_string())
}

#[tauri::command]
pub fn list_forward_rules(db_state: State<'_, DbState>) -> Result<Vec<db::ForwardRuleDto>, String> {
    let conn = db_state.db.lock().map_err(|_| "数据库繁忙".to_string())?;
    db::list_forward_rules(&conn)
}

#[tauri::command]
pub fn create_forward_rule(
    db_state: State<'_, DbState>,
    input: db::ForwardRuleInput,
) -> Result<db::ForwardRuleDto, String> {
    let conn = db_state.db.lock().map_err(|_| "数据库繁忙".to_string())?;
    let rule = db::create_forward_rule(&conn, &input)?;
    logging::ok(format!(
        "新建端口转发规则：{} · {}:{} → {}",
        rule.id, rule.local_host, rule.local_port, rule.remote_host
    ));
    Ok(rule)
}

#[tauri::command]
pub async fn delete_forward_rule(
    app: AppHandle,
    db_state: State<'_, DbState>,
    manager: State<'_, ForwardManager>,
    id: String,
) -> Result<(), String> {
    let rule_id = id.parse::<i64>().map_err(|_| "无效的规则 id".to_string())?;
    stop_by_id(&app, &manager, rule_id);
    let conn = db_state.db.lock().map_err(|_| "数据库繁忙".to_string())?;
    db::delete_forward_rule(&conn, rule_id)?;
    logging::warn(format!("删除端口转发规则：{rule_id}"));
    Ok(())
}

#[tauri::command]
pub fn list_active_forwards(manager: State<'_, ForwardManager>) -> Vec<String> {
    manager
        .inner
        .lock()
        .map(|inner| inner.keys().map(|id| id.to_string()).collect())
        .unwrap_or_default()
}

#[tauri::command]
pub async fn start_forward(
    app: AppHandle,
    db_state: State<'_, DbState>,
    manager: State<'_, ForwardManager>,
    id: String,
) -> Result<(), String> {
    let rule_id = id.parse::<i64>().map_err(|_| "无效的规则 id".to_string())?;
    if manager
        .inner
        .lock()
        .map_err(|_| "转发管理器繁忙".to_string())?
        .contains_key(&rule_id)
    {
        return Err("该规则已在运行".into());
    }

    let (rule, host, jumps) = {
        let conn = db_state.db.lock().map_err(|_| "数据库繁忙".to_string())?;
        let rule = db::get_forward_rule(&conn, rule_id)?.ok_or_else(|| "规则不存在".to_string())?;
        let host_id = rule
            .host_id
            .parse::<i64>()
            .map_err(|_| "无效的主机 id".to_string())?;
        let host = db::get(&conn, host_id)?.ok_or_else(|| "经由主机不存在".to_string())?;
        let jumps = resolve_jump_hosts(&conn, &host, None)?;
        (rule, host, jumps)
    };
    let password = if host.auth_method == "password" {
        match secrets::get(&host.id)? {
            Some(value) => Some(value),
            None => {
                return Err("该主机没有保存密码，请先在终端连接并保存凭据".into());
            }
        }
    } else {
        None
    };

    if rule.kind == "remote" {
        let mut chain = connect_host_chain(
            &db_state,
            &host,
            &jumps,
            &host.auth_method,
            password,
            None,
            Some((rule.local_host.clone(), rule.local_port)),
        )
        .await
        .map_err(connect_error)?;
        let mut session = chain.target;
        let jump_sessions = std::mem::take(&mut chain.jumps);
        let bind_host = rule.remote_host.clone();
        let bind_port = rule.remote_port;
        session
            .tcpip_forward(bind_host.clone(), bind_port as u32)
            .await
            .map_err(|error| format!("远端端口转发请求失败：{error}"))?;

        let (stop_tx, mut stop_rx) = watch::channel(false);
        let manager_inner = manager.inner.clone();
        let app_task = app.clone();
        let task = tokio::spawn(async move {
            loop {
                if stop_rx.changed().await.is_err() || *stop_rx.borrow() {
                    break;
                }
            }
            let _ = session
                .cancel_tcpip_forward(bind_host, bind_port as u32)
                .await;
            let _ = session
                .disconnect(Disconnect::ByApplication, "", "en")
                .await;
            for jump in jump_sessions {
                let _ = jump.disconnect(Disconnect::ByApplication, "", "en").await;
            }
            if let Ok(mut inner) = manager_inner.lock() {
                inner.remove(&rule_id);
            }
            emit_status(&app_task, rule_id, "stopped", None);
        });

        manager
            .inner
            .lock()
            .map_err(|_| "转发管理器繁忙".to_string())?
            .insert(
                rule_id,
                ForwardRuntime {
                    stop: stop_tx,
                    task,
                },
            );
        emit_status(&app, rule_id, "running", None);
        return Ok(());
    }

    let listener = TcpListener::bind((rule.local_host.as_str(), rule.local_port))
        .await
        .map_err(|error| format!("本地端口 {} 无法监听：{error}", rule.local_port))?;

    let chain = connect_host_chain(
        &db_state,
        &host,
        &jumps,
        &host.auth_method,
        password,
        None,
        None,
    )
    .await
    .map_err(connect_error)?;
    let session = Arc::new(chain.target);
    let jump_sessions = chain.jumps;

    let (stop_tx, mut stop_rx) = watch::channel(false);
    let manager_inner = manager.inner.clone();
    let app_task = app.clone();
    let target_host = rule.remote_host.clone();
    let target_port = rule.remote_port;
    let dynamic = rule.kind == "dynamic";
    let task = tokio::spawn(async move {
        loop {
            tokio::select! {
                changed = stop_rx.changed() => {
                    if changed.is_err() || *stop_rx.borrow() { break; }
                }
                accepted = listener.accept() => {
                    let (stream, peer) = match accepted {
                        Ok(value) => value,
                        Err(error) => {
                            emit_status(&app_task, rule_id, "error", Some(format!("本地监听失败：{error}")));
                            break;
                        }
                    };
                    let session = session.clone();
                    let target_host = target_host.clone();
                    tokio::spawn(async move {
                        if dynamic {
                            let _ = socks5_bridge(stream, session, peer).await;
                        } else {
                            let _ = bridge(stream, session, target_host, target_port, peer).await;
                        }
                    });
                }
            }
        }
        for jump in jump_sessions {
            let _ = jump.disconnect(Disconnect::ByApplication, "", "en").await;
        }
        if let Ok(mut inner) = manager_inner.lock() {
            inner.remove(&rule_id);
        }
        emit_status(&app_task, rule_id, "stopped", None);
    });

    manager
        .inner
        .lock()
        .map_err(|_| "转发管理器繁忙".to_string())?
        .insert(
            rule_id,
            ForwardRuntime {
                stop: stop_tx,
                task,
            },
        );
    emit_status(&app, rule_id, "running", None);
    logging::ok(format!("启动端口转发：{rule_id}"));
    Ok(())
}

#[tauri::command]
pub fn stop_forward(
    app: AppHandle,
    manager: State<'_, ForwardManager>,
    id: String,
) -> Result<(), String> {
    let rule_id = id.parse::<i64>().map_err(|_| "无效的规则 id".to_string())?;
    if !stop_by_id(&app, &manager, rule_id) {
        return Err("该规则未在运行".into());
    }
    logging::ok(format!("停止端口转发：{rule_id}"));
    Ok(())
}

fn stop_by_id(app: &AppHandle, manager: &ForwardManager, rule_id: i64) -> bool {
    let runtime = manager
        .inner
        .lock()
        .ok()
        .and_then(|mut inner| inner.remove(&rule_id));
    if let Some(runtime) = runtime {
        let _ = runtime.stop.send(true);
        runtime.task.abort();
        emit_status(app, rule_id, "stopped", None);
        true
    } else {
        false
    }
}

async fn bridge(
    mut local: TcpStream,
    session: Arc<client::Handle<ClientHandler>>,
    target_host: String,
    target_port: u16,
    peer: std::net::SocketAddr,
) -> Result<(), String> {
    let channel = session
        .channel_open_direct_tcpip(
            target_host,
            target_port as u32,
            "127.0.0.1",
            peer.port() as u32,
        )
        .await
        .map_err(|error| format!("打开远端通道失败：{error}"))?;
    let mut remote = channel.into_stream();
    tokio::io::copy_bidirectional(&mut local, &mut remote)
        .await
        .map_err(|error| format!("隧道传输失败：{error}"))?;
    Ok(())
}

async fn socks5_bridge(
    mut local: TcpStream,
    session: Arc<client::Handle<ClientHandler>>,
    peer: std::net::SocketAddr,
) -> Result<(), String> {
    let mut greeting = [0u8; 2];
    local
        .read_exact(&mut greeting)
        .await
        .map_err(|error| error.to_string())?;
    if greeting[0] != 0x05 {
        return Err("不是 SOCKS5 请求".into());
    }
    let mut methods = vec![0u8; greeting[1] as usize];
    local
        .read_exact(&mut methods)
        .await
        .map_err(|error| error.to_string())?;
    if !methods.contains(&0x00) {
        local.write_all(&[0x05, 0xff]).await.ok();
        return Err("SOCKS5 客户端不支持无认证".into());
    }
    local.write_all(&[0x05, 0x00]).await.ok();

    let mut header = [0u8; 4];
    local
        .read_exact(&mut header)
        .await
        .map_err(|error| error.to_string())?;
    if header[0] != 0x05 || header[1] != 0x01 {
        local
            .write_all(&[0x05, 0x07, 0x00, 0x01, 0, 0, 0, 0, 0, 0])
            .await
            .ok();
        return Err("仅支持 SOCKS5 CONNECT".into());
    }
    let host = match header[3] {
        0x01 => {
            let mut addr = [0u8; 4];
            local
                .read_exact(&mut addr)
                .await
                .map_err(|e| e.to_string())?;
            std::net::Ipv4Addr::from(addr).to_string()
        }
        0x03 => {
            let mut len = [0u8; 1];
            local
                .read_exact(&mut len)
                .await
                .map_err(|e| e.to_string())?;
            let mut name = vec![0u8; len[0] as usize];
            local
                .read_exact(&mut name)
                .await
                .map_err(|e| e.to_string())?;
            String::from_utf8_lossy(&name).to_string()
        }
        0x04 => {
            let mut addr = [0u8; 16];
            local
                .read_exact(&mut addr)
                .await
                .map_err(|e| e.to_string())?;
            std::net::Ipv6Addr::from(addr).to_string()
        }
        _ => {
            local
                .write_all(&[0x05, 0x08, 0x00, 0x01, 0, 0, 0, 0, 0, 0])
                .await
                .ok();
            return Err("不支持的 SOCKS5 地址类型".into());
        }
    };
    let mut port_bytes = [0u8; 2];
    local
        .read_exact(&mut port_bytes)
        .await
        .map_err(|e| e.to_string())?;
    let port = u16::from_be_bytes(port_bytes);

    let channel = match session
        .channel_open_direct_tcpip(host, port as u32, "127.0.0.1", peer.port() as u32)
        .await
    {
        Ok(channel) => channel,
        Err(_) => {
            local
                .write_all(&[0x05, 0x05, 0x00, 0x01, 0, 0, 0, 0, 0, 0])
                .await
                .ok();
            return Err("SOCKS5 目标不可达".into());
        }
    };
    local
        .write_all(&[0x05, 0x00, 0x00, 0x01, 0, 0, 0, 0, 0, 0])
        .await
        .map_err(|e| e.to_string())?;
    let mut remote = channel.into_stream();
    tokio::io::copy_bidirectional(&mut local, &mut remote)
        .await
        .map_err(|error| error.to_string())?;
    Ok(())
}
