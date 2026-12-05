use std::fs;
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

use serde::Serialize;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalEntry {
    name: String,
    path: String,
    kind: String,
    size: u64,
    modified: u64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalListing {
    path: String,
    entries: Vec<LocalEntry>,
}

fn error(prefix: &str, value: impl std::fmt::Display) -> String {
    format!("{prefix}：{value}")
}

fn display_path(path: &Path) -> String {
    let value = path.to_string_lossy();
    value.strip_prefix(r"\\?\").unwrap_or(&value).to_string()
}

fn home_dir() -> PathBuf {
    std::env::var_os("USERPROFILE")
        .map(PathBuf::from)
        .filter(|path| path.is_dir())
        .or_else(|| std::env::current_dir().ok())
        .unwrap_or_else(|| PathBuf::from("C:\\"))
}

fn listing(path: &Path) -> Result<LocalListing, String> {
    let resolved = path
        .canonicalize()
        .map_err(|value| error("打开本地目录失败", value))?;
    let mut entries = Vec::new();
    let dir = fs::read_dir(&resolved).map_err(|value| error("读取本地目录失败", value))?;
    for item in dir {
        let item = match item {
            Ok(value) => value,
            Err(_) => continue,
        };
        let meta = match fs::symlink_metadata(item.path()) {
            Ok(value) => value,
            Err(_) => continue,
        };
        let name = item.file_name().to_string_lossy().to_string();
        let kind = if meta.file_type().is_symlink() {
            "link"
        } else if meta.is_dir() {
            "dir"
        } else {
            "file"
        };
        let modified = meta
            .modified()
            .ok()
            .and_then(|value| value.duration_since(UNIX_EPOCH).ok())
            .map(|value| value.as_secs())
            .unwrap_or(0);
        entries.push(LocalEntry {
            name,
            path: display_path(&item.path()),
            kind: kind.into(),
            size: if meta.is_dir() { 0 } else { meta.len() },
            modified,
        });
    }
    entries.sort_by(|a, b| {
        b.kind
            .eq("dir")
            .cmp(&a.kind.eq("dir"))
            .then_with(|| a.name.to_lowercase().cmp(&b.name.to_lowercase()))
    });
    Ok(LocalListing {
        path: display_path(&resolved),
        entries,
    })
}

#[tauri::command]
pub fn local_home() -> Result<String, String> {
    Ok(display_path(&home_dir()))
}

#[tauri::command]
pub fn local_list(path: Option<String>) -> Result<LocalListing, String> {
    let requested = path
        .filter(|value| !value.trim().is_empty())
        .map(PathBuf::from)
        .unwrap_or_else(home_dir);
    listing(&requested)
}

#[tauri::command]
pub fn local_parent(path: String) -> Result<String, String> {
    let resolved = Path::new(&path)
        .canonicalize()
        .map_err(|value| error("打开本地目录失败", value))?;
    Ok(resolved
        .parent()
        .map(display_path)
        .unwrap_or_else(|| display_path(&resolved)))
}

#[tauri::command]
pub fn local_exists(path: String) -> bool {
    Path::new(&path).exists()
}
