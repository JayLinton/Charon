use portable_pty::{native_pty_system, Child, CommandBuilder, MasterPty, PtySize};
use serde::Serialize;
use std::{
    collections::HashMap,
    io::{Read, Write},
    sync::{mpsc, Arc, Mutex},
};
use tauri::{AppHandle, Emitter, State};

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct LocalDataEvent {
    session_id: String,
    data: String,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct LocalStatusEvent {
    session_id: String,
    status: String,
    message: Option<String>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalOpenResult {
    status: String,
    session_id: Option<String>,
    message: Option<String>,
}

struct LocalSession {
    writer: mpsc::Sender<Vec<u8>>,
    master: Box<dyn MasterPty + Send>,
    child: Box<dyn Child + Send + Sync>,
    buffer: Arc<Mutex<String>>,
}

#[derive(Default)]
pub(crate) struct LocalInner {
    sessions: Mutex<HashMap<String, LocalSession>>,
}

#[derive(Default, Clone)]
pub struct LocalManager {
    pub(crate) inner: Arc<LocalInner>,
}

fn fail(message: impl ToString) -> LocalOpenResult {
    LocalOpenResult {
        status: "error".into(),
        session_id: None,
        message: Some(message.to_string()),
    }
}

#[tauri::command]
pub fn open_local_shell(
    app: AppHandle,
    manager: State<'_, LocalManager>,
    kind: String,
) -> LocalOpenResult {
    let pty_system = native_pty_system();
    let size = PtySize {
        rows: 30,
        cols: 110,
        pixel_width: 0,
        pixel_height: 0,
    };
    let pair = match pty_system.openpty(size) {
        Ok(pair) => pair,
        Err(error) => return fail(format!("无法创建本地终端：{error}")),
    };

    let command = match kind.as_str() {
        "cmd" => "cmd.exe",
        _ => "powershell.exe",
    };
    let mut cmd = CommandBuilder::new(command);
    if command == "powershell.exe" {
        cmd.arg("-NoLogo");
    }
    cmd.env("TERM", "xterm-256color");
    if let Ok(cwd) = std::env::current_dir() {
        cmd.cwd(cwd);
    }

    let mut child = match pair.slave.spawn_command(cmd) {
        Ok(child) => child,
        Err(error) => return fail(format!("无法启动 {command}：{error}")),
    };
    drop(pair.slave);

    let mut reader = match pair.master.try_clone_reader() {
        Ok(reader) => reader,
        Err(error) => {
            let _ = child.kill();
            return fail(format!("无法读取本地终端：{error}"));
        }
    };
    let mut writer = match pair.master.take_writer() {
        Ok(writer) => writer,
        Err(error) => {
            let _ = child.kill();
            return fail(format!("无法写入本地终端：{error}"));
        }
    };

    let session_id = format!("local~{}", uuid::Uuid::new_v4().simple());
    let buffer = Arc::new(Mutex::new(String::new()));
    let (tx, rx) = mpsc::channel::<Vec<u8>>();
    std::thread::spawn(move || {
        while let Ok(data) = rx.recv() {
            if writer.write_all(&data).is_err() {
                break;
            }
            let _ = writer.flush();
        }
    });

    if let Ok(mut sessions) = manager.inner.sessions.lock() {
        sessions.insert(
            session_id.clone(),
            LocalSession {
                writer: tx,
                master: pair.master,
                child,
                buffer: buffer.clone(),
            },
        );
    }

    let read_app = app.clone();
    let read_manager = manager.inner.clone();
    let read_id = session_id.clone();
    let read_buffer = buffer.clone();
    std::thread::spawn(move || {
        let mut buf = [0u8; 8192];
        loop {
            match reader.read(&mut buf) {
                Ok(0) => break,
                Ok(n) => {
                    let data = String::from_utf8_lossy(&buf[..n]).into_owned();
                    if let Ok(mut history) = read_buffer.lock() {
                        history.push_str(&data);
                        if history.len() > 262_144 {
                            let mut keep = history.len() - 262_144;
                            while !history.is_char_boundary(keep) {
                                keep += 1;
                            }
                            *history = history[keep..].to_string();
                        }
                    }
                    let _ = read_app.emit(
                        "ssh://data",
                        LocalDataEvent {
                            session_id: read_id.clone(),
                            data,
                        },
                    );
                }
                Err(_) => break,
            }
        }
        if let Ok(mut sessions) = read_manager.sessions.lock() {
            if let Some(mut session) = sessions.remove(&read_id) {
                let _ = session.child.kill();
            }
        }
        let _ = read_app.emit(
            "ssh://status",
            LocalStatusEvent {
                session_id: read_id,
                status: "closed".into(),
                message: None,
            },
        );
    });

    LocalOpenResult {
        status: "connected".into(),
        session_id: Some(session_id),
        message: None,
    }
}

#[tauri::command]
pub fn local_snapshot(
    manager: State<'_, LocalManager>,
    session_id: String,
) -> Result<String, String> {
    let sessions = manager
        .inner
        .sessions
        .lock()
        .map_err(|_| "本地终端繁忙".to_string())?;
    let session = sessions
        .get(&session_id)
        .ok_or_else(|| "本地终端已关闭".to_string())?;
    session
        .buffer
        .lock()
        .map(|value| value.clone())
        .map_err(|_| "本地终端繁忙".to_string())
}

#[tauri::command]
pub fn local_write(
    manager: State<'_, LocalManager>,
    session_id: String,
    data: String,
) -> Result<(), String> {
    let sessions = manager
        .inner
        .sessions
        .lock()
        .map_err(|_| "本地终端繁忙".to_string())?;
    let session = sessions
        .get(&session_id)
        .ok_or_else(|| "本地终端已关闭".to_string())?;
    session
        .writer
        .send(data.into_bytes())
        .map_err(|_| "本地终端已关闭".to_string())
}

#[tauri::command]
pub fn local_resize(
    manager: State<'_, LocalManager>,
    session_id: String,
    cols: u32,
    rows: u32,
) -> Result<(), String> {
    let sessions = manager
        .inner
        .sessions
        .lock()
        .map_err(|_| "本地终端繁忙".to_string())?;
    let session = sessions
        .get(&session_id)
        .ok_or_else(|| "本地终端已关闭".to_string())?;
    session
        .master
        .resize(PtySize {
            rows: rows.max(5) as u16,
            cols: cols.max(20) as u16,
            pixel_width: 0,
            pixel_height: 0,
        })
        .map_err(|error| format!("调整本地终端失败：{error}"))
}

#[tauri::command]
pub fn local_kill(manager: State<'_, LocalManager>, session_id: String) -> Result<(), String> {
    let mut sessions = manager
        .inner
        .sessions
        .lock()
        .map_err(|_| "本地终端繁忙".to_string())?;
    if let Some(mut session) = sessions.remove(&session_id) {
        let _ = session.child.kill();
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pty_spawns_and_streams_output() {
        let pty_system = native_pty_system();
        let pair = pty_system
            .openpty(PtySize {
                rows: 10,
                cols: 60,
                pixel_width: 0,
                pixel_height: 0,
            })
            .expect("openpty");
        let mut cmd = CommandBuilder::new("cmd.exe");
        cmd.arg("/C");
        cmd.arg("echo local-pty-ok");
        let mut child = pair.slave.spawn_command(cmd).expect("spawn");
        drop(pair.slave);
        let mut reader = pair.master.try_clone_reader().expect("reader");
        let mut output = Vec::new();
        let mut buf = [0u8; 1024];
        for _ in 0..20 {
            match reader.read(&mut buf) {
                Ok(0) => break,
                Ok(n) => {
                    output.extend_from_slice(&buf[..n]);
                    if String::from_utf8_lossy(&output).contains("local-pty-ok") {
                        break;
                    }
                }
                Err(_) => break,
            }
        }
        assert!(String::from_utf8_lossy(&output).contains("local-pty-ok"));
        let _ = child.wait();
    }
}
