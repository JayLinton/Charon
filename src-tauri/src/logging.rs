use std::fs::{create_dir_all, OpenOptions};
use std::io::{Read, Seek, SeekFrom, Write};
use std::panic::PanicHookInfo;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, OnceLock};

use chrono::Local;
use serde::{Deserialize, Serialize};
use tauri::Manager;
use tauri_plugin_dialog::DialogExt;

const LOG_FILE: &str = "charon.log";
const MAX_LOG_BYTES: u64 = 2 * 1024 * 1024;

static LOGGER: OnceLock<Mutex<Option<std::fs::File>>> = OnceLock::new();
static LOG_PATH: OnceLock<PathBuf> = OnceLock::new();

fn timestamp() -> String {
    Local::now().format("%Y-%m-%d %H:%M:%S").to_string()
}

pub fn log(level: &str, message: impl AsRef<str>) {
    if let Some(file) = LOGGER.get() {
        if let Ok(mut file) = file.lock() {
            let Some(slot) = file.as_mut() else {
                return;
            };
            let line = message.as_ref().replace(['\r', '\n'], " ");
            let _ = writeln!(slot, "[{}] [{}] {}", timestamp(), level, line);
            let _ = slot.flush();
            if let Some(path) = LOG_PATH.get() {
                let too_large = std::fs::metadata(path)
                    .map(|meta| meta.len() >= MAX_LOG_BYTES)
                    .unwrap_or(false);
                if too_large {
                    // Drop the live handle before rotating: Windows does not allow
                    // renaming a file that is still open for writing.
                    let backup = path.with_extension("log.1");
                    *file = None;
                    let _ = std::fs::remove_file(&backup);
                    let _ = std::fs::rename(path, &backup);
                    if let Ok(next) = OpenOptions::new()
                        .create(true)
                        .append(true)
                        .read(true)
                        .open(path)
                    {
                        *file = Some(next);
                    }
                }
            }
        }
    }
}

pub fn ok(message: impl AsRef<str>) {
    log("OK", message);
}

pub fn warn(message: impl AsRef<str>) {
    log("WARN", message);
}

pub fn error(message: impl AsRef<str>) {
    log("ERROR", message);
}

fn install_panic_hook() {
    let previous = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |info: &PanicHookInfo<'_>| {
        log(
            "PANIC",
            format!("{}\\n{}", info, std::backtrace::Backtrace::force_capture()),
        );
        previous(info);
    }));
}

fn log_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_log_dir()
        .map_err(|error| format!("无法定位日志目录：{error}"))?;
    create_dir_all(&dir).map_err(|error| format!("无法创建日志目录：{error}"))?;
    Ok(dir)
}

fn rotate_if_needed(path: &Path) {
    let too_large = std::fs::metadata(path)
        .map(|meta| meta.len() >= MAX_LOG_BYTES)
        .unwrap_or(false);
    if !too_large {
        return;
    }
    let backup = path.with_extension("log.1");
    let _ = std::fs::remove_file(&backup);
    let _ = std::fs::rename(path, backup);
}

pub fn init(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = log_dir(app)?;
    let path = dir.join(LOG_FILE);
    let _ = LOG_PATH.set(path.clone());
    rotate_if_needed(&path);
    let file = OpenOptions::new()
        .create(true)
        .append(true)
        .read(true)
        .open(&path)
        .map_err(|error| format!("无法打开日志文件：{error}"))?;
    let _ = LOGGER.set(Mutex::new(Some(file)));
    install_panic_hook();
    log(
        "INFO",
        format!("Charon {} started", env!("CARGO_PKG_VERSION")),
    );
    Ok(path)
}

pub fn open_log_dir(app: tauri::AppHandle) -> Result<String, String> {
    let dir = log_dir(&app)?;
    std::process::Command::new("explorer")
        .arg(&dir)
        .spawn()
        .map_err(|error| format!("无法打开日志目录：{error}"))?;
    Ok(dir.to_string_lossy().to_string())
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct LogEntry {
    pub time: String,
    pub level: String,
    pub message: String,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LogQuery {
    pub level: Option<String>,
    pub search: Option<String>,
    pub limit: Option<usize>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LogPage {
    pub entries: Vec<LogEntry>,
    pub total: usize,
    pub path: String,
    pub max_bytes: u64,
}

pub fn parse_log(text: &str) -> Vec<LogEntry> {
    let mut entries: Vec<LogEntry> = Vec::new();
    for raw in text.lines() {
        let line = raw.trim_end_matches('\r');
        if let Some(rest) = line.strip_prefix('[') {
            if let Some(close) = rest.find("] [") {
                let time = &rest[..close];
                let after = &rest[close + 3..];
                if let Some(level_end) = after.find("] ") {
                    let level = &after[..level_end];
                    let message = after[level_end + 2..].to_string();
                    entries.push(LogEntry {
                        time: time.to_string(),
                        level: level.to_string(),
                        message,
                    });
                    continue;
                }
            }
        }
        if let Some(last) = entries.last_mut() {
            last.message.push('\n');
            last.message.push_str(line);
        }
    }
    entries
}

fn filter_entries(entries: Vec<LogEntry>, query: &LogQuery) -> (Vec<LogEntry>, usize) {
    let level = query
        .level
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty() && !value.eq_ignore_ascii_case("ALL"))
        .map(str::to_uppercase);
    let needle = query
        .search
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(str::to_lowercase);
    let matching: Vec<LogEntry> = entries
        .into_iter()
        .filter(|entry| {
            level
                .as_deref()
                .map(|wanted| {
                    if wanted == "WARN" || wanted == "WARNING" {
                        entry.level == "WARN" || entry.level == "WARNING"
                    } else if wanted == "ERROR" || wanted == "ERR" {
                        entry.level == "ERROR" || entry.level == "ERR"
                    } else {
                        entry.level.eq_ignore_ascii_case(wanted)
                    }
                })
                .unwrap_or(true)
        })
        .filter(|entry| {
            needle
                .as_deref()
                .map(|term| {
                    entry.message.to_lowercase().contains(term)
                        || entry.time.contains(term)
                        || entry.level.to_lowercase().contains(term)
                })
                .unwrap_or(true)
        })
        .collect();
    let total = matching.len();
    let limit = query.limit.unwrap_or(1000).clamp(1, 5000);
    let start = total.saturating_sub(limit);
    (matching[start..].to_vec(), total)
}

fn read_entries(path: &Path, query: &LogQuery) -> Result<(Vec<LogEntry>, usize), String> {
    let mut text = String::new();
    match std::fs::File::open(path) {
        Ok(mut file) => {
            file.read_to_string(&mut text)
                .map_err(|error| format!("读取日志失败：{error}"))?;
        }
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => {}
        Err(error) => return Err(format!("读取日志失败：{error}")),
    }
    Ok(filter_entries(parse_log(&text), query))
}

#[tauri::command]
pub fn logs_read(app: tauri::AppHandle, query: Option<LogQuery>) -> Result<LogPage, String> {
    let path = log_dir(&app)?.join(LOG_FILE);
    let (entries, total) = read_entries(&path, &query.unwrap_or_default())?;
    Ok(LogPage {
        entries,
        total,
        path: path.to_string_lossy().to_string(),
        max_bytes: MAX_LOG_BYTES,
    })
}

#[tauri::command]
pub fn logs_clear(app: tauri::AppHandle) -> Result<(), String> {
    let path = log_dir(&app)?.join(LOG_FILE);
    if let Some(shared) = LOGGER.get() {
        let mut file = shared.lock().map_err(|_| "日志文件繁忙".to_string())?;
        if let Some(slot) = file.as_mut() {
            slot.set_len(0)
                .map_err(|error| format!("清空日志失败：{error}"))?;
            let _ = slot.seek(SeekFrom::Start(0));
        } else {
            std::fs::write(&path, b"").map_err(|error| format!("清空日志失败：{error}"))?;
        }
    } else if path.exists() {
        std::fs::write(&path, b"").map_err(|error| format!("清空日志失败：{error}"))?;
    }
    ok("运行日志已清空");
    Ok(())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ExportPayload {
    app: &'static str,
    kind: &'static str,
    exported_at: String,
    path: String,
    entries: Vec<LogEntry>,
}

#[tauri::command]
pub async fn logs_export(
    app: tauri::AppHandle,
    format: Option<String>,
) -> Result<Option<String>, String> {
    let format = format.unwrap_or_else(|| "txt".to_string()).to_lowercase();
    if format != "txt" && format != "json" {
        return Err("不支持的导出格式".into());
    }
    let dir = log_dir(&app)?;
    let log_path = dir.join(LOG_FILE);
    let (entries, _) = read_entries(&log_path, &LogQuery::default())?;

    let test_target = if cfg!(debug_assertions) {
        std::env::var("CHARON_TEST_LOG_EXPORT_PATH")
            .ok()
            .filter(|path| !path.is_empty())
    } else {
        None
    };
    let target: PathBuf = match test_target {
        Some(path) => PathBuf::from(path),
        None => {
            let filter = if format == "json" { "JSON" } else { "TXT" };
            let suffix = if format == "json" { "json" } else { "txt" };
            let picked = app
                .dialog()
                .file()
                .add_filter(filter, &[suffix])
                .set_file_name(format!(
                    "charon-log-{}.{suffix}",
                    Local::now().format("%Y%m%d-%H%M%S")
                ))
                .blocking_save_file();
            let Some(picked) = picked else {
                return Ok(None);
            };
            picked.into_path().map_err(|error| error.to_string())?
        }
    };

    let body = if format == "json" {
        serde_json::to_string_pretty(&ExportPayload {
            app: "Charon",
            kind: "runtime-log",
            exported_at: Local::now().format("%Y-%m-%d %H:%M:%S").to_string(),
            path: log_path.to_string_lossy().to_string(),
            entries: entries.clone(),
        })
        .map_err(|error| error.to_string())?
    } else {
        entries
            .iter()
            .map(|entry| format!("[{}] [{}] {}", entry.time, entry.level, entry.message))
            .collect::<Vec<_>>()
            .join("\n")
            + "\n"
    };
    std::fs::write(&target, body).map_err(|error| format!("写入日志导出文件失败：{error}"))?;
    ok(format!(
        "运行日志已导出：{}（{} 条）",
        target.to_string_lossy(),
        entries.len()
    ));
    Ok(Some(target.to_string_lossy().into_owned()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_multiline_panic_entries() {
        let text = "[2026-12-26 00:00:00] [INFO] started\n[2026-12-26 00:00:01] [PANIC] boom\nstack line 1\nstack line 2\n";
        let entries = parse_log(text);
        assert_eq!(entries.len(), 2);
        assert_eq!(entries[0].level, "INFO");
        assert_eq!(entries[1].message, "boom\nstack line 1\nstack line 2");
    }

    #[test]
    fn filters_level_search_and_tail_limit() {
        let entries = parse_log(
            "[t1] [INFO] alpha\n[t2] [WARN] beta warning\n[t3] [ERROR] gamma failed\n[t4] [WARN] delta warning\n",
        );
        let (warnings, total) = filter_entries(
            entries.clone(),
            &LogQuery {
                level: Some("warn".into()),
                search: None,
                limit: None,
            },
        );
        assert_eq!(total, 2);
        assert_eq!(warnings[0].time, "t2");
        let (found, total) = filter_entries(
            entries.clone(),
            &LogQuery {
                level: None,
                search: Some("GAMMA".into()),
                limit: None,
            },
        );
        assert_eq!(total, 1);
        assert_eq!(found[0].level, "ERROR");
        let (tail, total) = filter_entries(
            entries,
            &LogQuery {
                level: None,
                search: None,
                limit: Some(2),
            },
        );
        assert_eq!(total, 4);
        assert_eq!(tail.len(), 2);
        assert_eq!(tail[0].time, "t3");
    }
}
