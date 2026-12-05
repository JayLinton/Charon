use std::fs::{create_dir_all, OpenOptions};
use std::io::Write;
use std::panic::PanicHookInfo;
use std::path::PathBuf;
use std::sync::{Mutex, OnceLock};

use chrono::Local;
use tauri::Manager;

static LOGGER: OnceLock<Mutex<std::fs::File>> = OnceLock::new();

fn timestamp() -> String {
    Local::now().format("%Y-%m-%d %H:%M:%S").to_string()
}

pub fn log(level: &str, message: impl AsRef<str>) {
    if let Some(file) = LOGGER.get() {
        if let Ok(mut file) = file.lock() {
            let _ = writeln!(file, "[{}] [{}] {}", timestamp(), level, message.as_ref());
            let _ = file.flush();
        }
    }
}

fn install_panic_hook() {
    let previous = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |info: &PanicHookInfo<'_>| {
        log(
            "PANIC",
            format!("{}\n{}", info, std::backtrace::Backtrace::force_capture()),
        );
        previous(info);
    }));
}

pub fn init(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_log_dir()
        .map_err(|error| format!("无法定位日志目录：{error}"))?;
    create_dir_all(&dir).map_err(|error| format!("无法创建日志目录：{error}"))?;
    let path = dir.join("charon.log");
    let file = OpenOptions::new()
        .create(true)
        .append(true)
        .open(&path)
        .map_err(|error| format!("无法打开日志文件：{error}"))?;
    let _ = LOGGER.set(Mutex::new(file));
    install_panic_hook();
    log(
        "INFO",
        format!("Charon {} started", env!("CARGO_PKG_VERSION")),
    );
    Ok(path)
}

pub fn open_log_dir(app: tauri::AppHandle) -> Result<String, String> {
    let dir = app
        .path()
        .app_log_dir()
        .map_err(|error| format!("无法定位日志目录：{error}"))?;
    create_dir_all(&dir).map_err(|error| format!("无法创建日志目录：{error}"))?;
    std::process::Command::new("explorer")
        .arg(&dir)
        .spawn()
        .map_err(|error| format!("无法打开日志目录：{error}"))?;
    Ok(dir.to_string_lossy().to_string())
}
