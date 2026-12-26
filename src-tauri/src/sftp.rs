use std::collections::HashMap;
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};

use russh_sftp::protocol::FileType;
use serde::Serialize;
use tauri::{Emitter, State};
use tauri_plugin_dialog::DialogExt;
use tokio::io::{AsyncReadExt, AsyncWriteExt};

use crate::host_commands::DbState;
use crate::logging;
use crate::ssh::open_sftp_session;

#[derive(Default)]
pub struct SftpTransfers {
    flags: Mutex<HashMap<String, Arc<AtomicBool>>>,
}

impl SftpTransfers {
    fn register(&self, id: &str) -> Arc<AtomicBool> {
        let flag = Arc::new(AtomicBool::new(false));
        if let Ok(mut flags) = self.flags.lock() {
            flags.insert(id.to_string(), flag.clone());
        }
        flag
    }

    fn finish(&self, id: &str) {
        if let Ok(mut flags) = self.flags.lock() {
            flags.remove(id);
        }
    }
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct SftpProgress {
    transfer_id: String,
    transferred: u64,
    total: u64,
    state: String,
}

fn emit_progress(app: &tauri::AppHandle, id: &str, transferred: u64, total: u64, state: &str) {
    let _ = app.emit(
        "sftp://progress",
        SftpProgress {
            transfer_id: id.to_string(),
            transferred,
            total,
            state: state.to_string(),
        },
    );
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SftpEntry {
    name: String,
    path: String,
    kind: String,
    size: u64,
    modified: u64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SftpListing {
    path: String,
    entries: Vec<SftpEntry>,
}

fn error(prefix: &str, value: impl std::fmt::Display) -> String {
    format!("{prefix}：{value}")
}

fn parent_path(path: &str) -> String {
    let trimmed = path.trim_end_matches('/');
    if trimmed.is_empty() {
        return "/".into();
    }
    match trimmed.rfind('/') {
        Some(0) | None => "/".into(),
        Some(index) => trimmed[..index].to_string(),
    }
}

fn join_remote(dir: &str, name: &str) -> String {
    let dir = dir.trim_end_matches('/');
    if dir.is_empty() {
        format!("/{name}")
    } else {
        format!("{dir}/{name}")
    }
}

#[tauri::command]
pub async fn sftp_home(db_state: State<'_, DbState>, host_id: String) -> Result<String, String> {
    let connection = open_sftp_session(&db_state, &host_id).await?;
    let home = connection
        .sftp
        .canonicalize(".")
        .await
        .map_err(|value| error("读取 SFTP 主目录失败", value))?;
    Ok(home.to_string())
}

#[tauri::command]
pub async fn sftp_list(
    db_state: State<'_, DbState>,
    host_id: String,
    path: Option<String>,
) -> Result<SftpListing, String> {
    let connection = open_sftp_session(&db_state, &host_id).await?;
    let requested = path.unwrap_or_default();
    let requested = if requested.trim().is_empty() {
        "."
    } else {
        requested.trim()
    };
    let resolved = connection
        .sftp
        .canonicalize(requested)
        .await
        .map_err(|value| error("打开远端目录失败", value))?;
    let mut entries = Vec::new();
    let mut dir = connection
        .sftp
        .read_dir(resolved.clone())
        .await
        .map_err(|value| error("读取远端目录失败", value))?;
    while let Some(entry) = dir.next() {
        let metadata = entry.metadata();
        let kind = match entry.file_type() {
            FileType::Dir => "dir",
            FileType::Symlink => "link",
            FileType::File => "file",
            FileType::Other => "other",
        };
        entries.push(SftpEntry {
            name: entry.file_name().to_string(),
            path: entry.path().to_string(),
            kind: kind.into(),
            size: metadata.size.unwrap_or(0),
            modified: metadata.mtime.unwrap_or(0) as u64,
        });
    }
    entries.sort_by(|a, b| {
        let dir_a = a.kind == "dir";
        let dir_b = b.kind == "dir";
        dir_b
            .cmp(&dir_a)
            .then_with(|| a.name.to_lowercase().cmp(&b.name.to_lowercase()))
    });

    Ok(SftpListing {
        path: resolved.to_string(),
        entries,
    })
}

#[tauri::command]
pub async fn sftp_parent(path: String) -> Result<String, String> {
    Ok(parent_path(&path))
}

#[tauri::command]
pub async fn sftp_mkdir(
    db_state: State<'_, DbState>,
    host_id: String,
    path: String,
) -> Result<(), String> {
    let connection = open_sftp_session(&db_state, &host_id).await?;
    connection
        .sftp
        .create_dir(path.trim())
        .await
        .map_err(|value| error("新建远端文件夹失败", value))?;
    logging::ok(format!("SFTP 新建文件夹：{host_id} · {}", path.trim()));
    Ok(())
}

#[tauri::command]
pub async fn sftp_remove(
    db_state: State<'_, DbState>,
    host_id: String,
    path: String,
) -> Result<(), String> {
    let connection = open_sftp_session(&db_state, &host_id).await?;
    let metadata = connection
        .sftp
        .symlink_metadata(path.trim())
        .await
        .map_err(|value| error("读取远端文件信息失败", value))?;
    let result = if metadata.file_type().is_dir() {
        connection.sftp.remove_dir(path.trim()).await
    } else {
        connection.sftp.remove_file(path.trim()).await
    };
    result.map_err(|value| error("删除远端文件失败", value))?;
    logging::warn(format!("SFTP 删除：{host_id} · {}", path.trim()));
    Ok(())
}

#[tauri::command]
pub async fn sftp_read_text(
    db_state: State<'_, DbState>,
    host_id: String,
    path: String,
) -> Result<String, String> {
    let connection = open_sftp_session(&db_state, &host_id).await?;
    let metadata = connection
        .sftp
        .metadata(path.trim())
        .await
        .map_err(|value| error("读取远端文件信息失败", value))?;
    if metadata.file_type().is_dir() {
        return Err("不能编辑文件夹".into());
    }
    if metadata.size.unwrap_or(0) > 2 * 1024 * 1024 {
        return Err("文件超过 2 MiB，暂不支持内置编辑".into());
    }
    let data = connection
        .sftp
        .read(path.trim())
        .await
        .map_err(|value| error("读取远端文件失败", value))?;
    String::from_utf8(data).map_err(|_| "文件不是 UTF-8 文本，无法内置编辑".to_string())
}

#[tauri::command]
pub async fn sftp_write_text(
    db_state: State<'_, DbState>,
    host_id: String,
    path: String,
    content: String,
) -> Result<(), String> {
    let connection = open_sftp_session(&db_state, &host_id).await?;
    let mut file = connection
        .sftp
        .create(path.trim())
        .await
        .map_err(|value| error("打开远端文件失败", value))?;
    file.write_all(content.as_bytes())
        .await
        .map_err(|value| error("写入远端文件失败", value))?;
    file.flush()
        .await
        .map_err(|value| error("写入远端文件失败", value))
}

#[tauri::command]
pub async fn sftp_copy(
    db_state: State<'_, DbState>,
    host_id: String,
    from: String,
    to: String,
) -> Result<(), String> {
    let connection = open_sftp_session(&db_state, &host_id).await?;
    let metadata = connection
        .sftp
        .metadata(from.trim())
        .await
        .map_err(|value| error("读取远端文件信息失败", value))?;
    if metadata.file_type().is_dir() {
        return Err("暂不支持复制文件夹".into());
    }
    if metadata.size.unwrap_or(0) > 64 * 1024 * 1024 {
        return Err("文件超过 64 MiB，暂不支持远端复制".into());
    }
    let data = connection
        .sftp
        .read(from.trim())
        .await
        .map_err(|value| error("读取远端文件失败", value))?;
    let mut file = connection
        .sftp
        .create(to.trim())
        .await
        .map_err(|value| error("创建目标文件失败", value))?;
    file.write_all(&data)
        .await
        .map_err(|value| error("写入目标文件失败", value))?;
    file.flush()
        .await
        .map_err(|value| error("写入目标文件失败", value))
}

#[tauri::command]
pub async fn sftp_rename(
    db_state: State<'_, DbState>,
    host_id: String,
    from: String,
    to: String,
) -> Result<(), String> {
    let connection = open_sftp_session(&db_state, &host_id).await?;
    connection
        .sftp
        .rename(from.trim(), to.trim())
        .await
        .map_err(|value| error("重命名远端文件失败", value))?;
    logging::ok(format!(
        "SFTP 重命名：{host_id} · {} → {}",
        from.trim(),
        to.trim()
    ));
    Ok(())
}

#[tauri::command]
pub async fn sftp_upload(
    app: tauri::AppHandle,
    transfers: State<'_, SftpTransfers>,
    db_state: State<'_, DbState>,
    host_id: String,
    local_path: String,
    remote_dir: String,
    transfer_id: Option<String>,
) -> Result<String, String> {
    let name = Path::new(&local_path)
        .file_name()
        .and_then(|value| value.to_str())
        .ok_or_else(|| "无效的本地文件名".to_string())?;
    let remote_path = join_remote(&remote_dir, name);
    let id = transfer_id.unwrap_or_default();
    let flag = transfers.register(&id);

    let connection = open_sftp_session(&db_state, &host_id).await?;
    let mut local = tokio::fs::File::open(&local_path)
        .await
        .map_err(|value| error("读取本地文件失败", value))?;
    let total = local.metadata().await.map(|value| value.len()).unwrap_or(0);
    let mut remote = connection
        .sftp
        .create(remote_path.clone())
        .await
        .map_err(|value| error("创建远端文件失败", value))?;

    let mut buffer = vec![0u8; 64 * 1024];
    let mut transferred = 0u64;
    loop {
        if flag.load(Ordering::Relaxed) {
            let _ = remote.shutdown().await;
            let _ = connection.sftp.remove_file(remote_path.clone()).await;
            transfers.finish(&id);
            logging::warn(format!("SFTP 上传已取消：{host_id} · {}", remote_path));
            return Err("传输已取消".into());
        }
        let read = local
            .read(&mut buffer)
            .await
            .map_err(|value| error("读取本地文件失败", value))?;
        if read == 0 {
            break;
        }
        remote
            .write_all(&buffer[..read])
            .await
            .map_err(|value| error("上传文件失败", value))?;
        transferred += read as u64;
        emit_progress(&app, &id, transferred, total, "progress");
    }
    remote
        .flush()
        .await
        .map_err(|value| error("刷新远端文件失败", value))?;
    remote
        .shutdown()
        .await
        .map_err(|value| error("关闭远端文件失败", value))?;
    emit_progress(&app, &id, transferred, total, "done");
    transfers.finish(&id);
    logging::ok(format!(
        "SFTP 上传完成：{host_id} · {} → {}（{transferred} 字节）",
        Path::new(&local_path).display(),
        remote_path
    ));
    Ok(remote_path)
}

#[tauri::command]
pub async fn sftp_download(
    app: tauri::AppHandle,
    transfers: State<'_, SftpTransfers>,
    db_state: State<'_, DbState>,
    host_id: String,
    remote_path: String,
    local_path: String,
    transfer_id: Option<String>,
) -> Result<u64, String> {
    let id = transfer_id.unwrap_or_default();
    let flag = transfers.register(&id);
    let connection = open_sftp_session(&db_state, &host_id).await?;
    let total = connection
        .sftp
        .metadata(remote_path.clone())
        .await
        .map(|value| value.size.unwrap_or(0))
        .unwrap_or(0);
    let mut remote = connection
        .sftp
        .open(&remote_path)
        .await
        .map_err(|value| error("打开远端文件失败", value))?;
    let mut local = tokio::fs::File::create(&local_path)
        .await
        .map_err(|value| error("创建本地文件失败", value))?;

    let mut buffer = vec![0u8; 64 * 1024];
    let mut transferred = 0u64;
    loop {
        if flag.load(Ordering::Relaxed) {
            let _ = local.shutdown().await;
            let _ = tokio::fs::remove_file(&local_path).await;
            transfers.finish(&id);
            logging::warn(format!("SFTP 下载已取消：{host_id} · {remote_path}"));
            return Err("传输已取消".into());
        }
        let read = remote
            .read(&mut buffer)
            .await
            .map_err(|value| error("下载文件失败", value))?;
        if read == 0 {
            break;
        }
        local
            .write_all(&buffer[..read])
            .await
            .map_err(|value| error("写入本地文件失败", value))?;
        transferred += read as u64;
        emit_progress(&app, &id, transferred, total, "progress");
    }
    local
        .shutdown()
        .await
        .map_err(|value| error("写入本地文件失败", value))?;
    emit_progress(&app, &id, transferred, total, "done");
    transfers.finish(&id);
    logging::ok(format!(
        "SFTP 下载完成：{host_id} · {remote_path} → {}（{transferred} 字节）",
        Path::new(&local_path).display()
    ));
    Ok(transferred)
}

#[tauri::command]
pub fn sftp_cancel(transfers: State<'_, SftpTransfers>, transfer_id: String) -> bool {
    if let Ok(flags) = transfers.flags.lock() {
        if let Some(flag) = flags.get(&transfer_id) {
            flag.store(true, Ordering::Relaxed);
            return true;
        }
    }
    false
}

#[tauri::command]
pub fn sftp_pick_upload(app: tauri::AppHandle) -> Option<String> {
    #[cfg(debug_assertions)]
    if let Ok(path) = std::env::var("CHARON_TEST_SFTP_UPLOAD") {
        if !path.trim().is_empty() {
            return Some(path);
        }
    }
    app.dialog()
        .file()
        .add_filter("所有文件", &["*"])
        .blocking_pick_file()
        .map(|value| value.to_string())
}

#[tauri::command]
pub fn sftp_pick_download(app: tauri::AppHandle, file_name: String) -> Option<String> {
    #[cfg(debug_assertions)]
    if let Ok(path) = std::env::var("CHARON_TEST_SFTP_DOWNLOAD") {
        if !path.trim().is_empty() {
            return Some(path);
        }
    }
    app.dialog()
        .file()
        .set_file_name(&file_name)
        .blocking_save_file()
        .map(|value| value.to_string())
}
