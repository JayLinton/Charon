#[cfg(windows)]
use std::os::windows::process::CommandExt;
use std::path::PathBuf;
use std::process::Command;
use std::sync::Mutex;

use serde_json::Value;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{Emitter, Manager, WindowEvent};
use tauri_plugin_dialog::DialogExt;

mod ai;
mod db;
mod docker;
mod forward;
mod groups;
mod host_commands;
mod keys;
mod known_hosts;
mod local;
mod local_shell;
mod logging;
mod monitor;
mod p0;
mod secrets;
mod sftp;
mod ssh;
mod sync;

use forward::ForwardManager;
use host_commands::DbState;
use local_shell::LocalManager;
use sftp::SftpTransfers;
use ssh::SshManager;

const AUTOSTART_KEY: &str = r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run";

fn show_main(app: &tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

#[tauri::command]
fn open_log_dir(app: tauri::AppHandle) -> Result<String, String> {
    logging::open_log_dir(app)
}

#[tauri::command]
fn open_external(url: String) -> Result<(), String> {
    if url.len() > 2048
        || !(url.starts_with("http://")
            || url.starts_with("https://")
            || url.starts_with("mailto:"))
    {
        return Err("仅支持打开 http/https/mailto 链接".into());
    }
    Command::new("rundll32")
        .args(["url.dll,FileProtocolHandler", &url])
        .creation_flags(0x08000000)
        .spawn()
        .map_err(|error| format!("无法打开链接：{error}"))?;
    Ok(())
}

#[tauri::command]
fn quit_app(app: tauri::AppHandle) {
    logging::log("INFO", "quit requested");
    app.exit(0);
}

#[tauri::command]
async fn set_autostart(enabled: bool) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || set_autostart_blocking(enabled))
        .await
        .map_err(|error| format!("无法更新开机启动项：{error}"))?
}

fn set_autostart_blocking(enabled: bool) -> Result<(), String> {
    let exe = std::env::current_exe().map_err(|error| format!("无法读取程序路径：{error}"))?;
    let mut command = Command::new("reg");
    if enabled {
        command.args([
            "add",
            AUTOSTART_KEY,
            "/v",
            "Charon",
            "/t",
            "REG_SZ",
            "/d",
            &exe.to_string_lossy(),
            "/f",
        ]);
    } else {
        command.args(["delete", AUTOSTART_KEY, "/v", "Charon", "/f"]);
    }
    let output = command
        .creation_flags(0x08000000)
        .output()
        .map_err(|error| format!("无法更新开机启动项：{error}"))?;
    if enabled && !output.status.success() {
        return Err(String::from_utf8_lossy(&output.stderr).trim().to_string());
    }
    Ok(())
}

#[tauri::command]
async fn autostart_enabled() -> bool {
    tauri::async_runtime::spawn_blocking(|| {
        Command::new("reg")
            .args(["query", AUTOSTART_KEY, "/v", "Charon"])
            .creation_flags(0x08000000)
            .output()
            .map(|output| output.status.success())
            .unwrap_or(false)
    })
    .await
    .unwrap_or(false)
}

#[tauri::command]
async fn save_audit(app: tauri::AppHandle, payload: Value) -> Result<Option<String>, String> {
    if payload.get("app").and_then(Value::as_str) != Some("Charon")
        || payload.get("kind").and_then(Value::as_str) != Some("audit")
    {
        return Err("invalid audit payload".into());
    }

    // Test-only bypass so automated runs never wait on a native dialog.
    let test_target = if cfg!(debug_assertions) {
        std::env::var("CHARON_TEST_AUDIT_PATH")
            .ok()
            .filter(|path| !path.is_empty())
    } else {
        None
    };

    let target: PathBuf = match test_target {
        Some(path) => PathBuf::from(path),
        None => {
            let picked = app
                .dialog()
                .file()
                .add_filter("JSON", &["json"])
                .set_file_name("charon-audit-log.json")
                .blocking_save_file();
            let Some(picked) = picked else {
                return Ok(None);
            };
            picked.into_path().map_err(|e| e.to_string())?
        }
    };

    let body = serde_json::to_string_pretty(&payload).map_err(|e| e.to_string())?;
    std::fs::write(&target, body).map_err(|e| e.to_string())?;
    Ok(Some(target.to_string_lossy().into_owned()))
}

#[tauri::command]
fn pick_key_file(app: tauri::AppHandle) -> Option<String> {
    app.dialog()
        .file()
        .add_filter("私钥", &["pem", "key", "ppk"])
        .add_filter("所有文件", &["*"])
        .blocking_pick_file()
        .and_then(|path| path.into_path().ok())
        .map(|path| path.to_string_lossy().into_owned())
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .invoke_handler(tauri::generate_handler![
            save_audit,
            pick_key_file,
            quit_app,
            set_autostart,
            autostart_enabled,
            open_log_dir,
            logging::logs_read,
            logging::logs_clear,
            logging::logs_export,
            open_external,
            keys::list_keys,
            keys::generate_key,
            keys::import_key,
            keys::export_public_key,
            keys::delete_key,
            host_commands::list_hosts,
            host_commands::create_host,
            host_commands::update_host,
            host_commands::delete_host,
            host_commands::reorder_hosts,
            host_commands::save_host_secret,
            host_commands::get_reveal_password_enabled,
            host_commands::set_reveal_password_enabled,
            host_commands::get_confirm_dangerous_enabled,
            host_commands::set_confirm_dangerous_enabled,
            host_commands::get_host_password,
            groups::list_groups,
            groups::create_group,
            groups::rename_group,
            groups::delete_group,
            known_hosts::list_known_hosts,
            known_hosts::delete_known_host,
            known_hosts::import_known_hosts,
            known_hosts::export_known_hosts,
            ssh::ssh_connect,
            ssh::ssh_test,
            ssh::detect_host_os,
            ssh::ssh_write,
            ssh::ssh_resize,
            ssh::ssh_disconnect,
            local_shell::open_local_shell,
            local_shell::local_snapshot,
            local_shell::local_write,
            local_shell::local_resize,
            local_shell::local_kill,
            ssh::ssh_trust_host_key,
            sftp::sftp_home,
            sftp::sftp_list,
            sftp::sftp_parent,
            sftp::sftp_mkdir,
            sftp::sftp_remove,
            sftp::sftp_rename,
            sftp::sftp_read_text,
            sftp::sftp_write_text,
            sftp::sftp_copy,
            sftp::sftp_upload,
            sftp::sftp_download,
            sftp::sftp_cancel,
            sftp::sftp_pick_upload,
            sftp::sftp_pick_download,
            local::local_home,
            local::local_list,
            local::local_parent,
            local::local_exists,
            forward::list_forward_rules,
            forward::create_forward_rule,
            forward::delete_forward_rule,
            forward::list_active_forwards,
            forward::start_forward,
            forward::stop_forward,
            sync::sync_export,
            sync::sync_import,
            sync::sync_webdav_status,
            sync::sync_webdav_save,
            sync::sync_webdav_test,
            sync::sync_webdav_upload,
            sync::sync_webdav_download,
            sync::sync_gist_status,
            sync::sync_gist_save,
            sync::sync_gist_test,
            sync::sync_gist_upload,
            sync::sync_gist_download,
            ai::ai_status,
            ai::ai_save_config,
            ai::ai_delete_provider,
            ai::ai_set_active,
            ai::ai_test_provider,
            ai::ai_chat,
            ai::ai_cancel,
            docker::docker_list,
            docker::docker_action,
            docker::docker_logs,
            monitor::monitor_stats,
            monitor::monitor_processes,
            monitor::monitor_network,
            p0::list_quick_commands,
            p0::create_quick_command,
            p0::update_quick_command,
            p0::delete_quick_command,
            p0::list_snippets,
            p0::create_snippet,
            p0::update_snippet,
            p0::delete_snippet,
            p0::list_command_history,
            p0::add_command_history,
            p0::clear_command_history,
            p0::list_host_favorites,
            p0::set_host_favorite
        ])
        .setup(|app| {
            if let Err(error) = logging::init(app.handle()) {
                eprintln!("logging unavailable: {error}");
            }
            let data_dir = app
                .path()
                .app_data_dir()
                .map_err(|e| std::io::Error::other(e.to_string()))?;
            let conn = db::open(&data_dir.join("charon.db")).map_err(std::io::Error::other)?;
            app.manage(DbState {
                db: Mutex::new(conn),
            });
            app.manage(SshManager::default());
            app.manage(LocalManager::default());
            app.manage(SftpTransfers::default());
            app.manage(ai::AiManager::default());
            app.manage(ForwardManager::default());
            let window = app
                .get_webview_window("main")
                .expect("main window should exist");
            let handle = app.handle().clone();
            let watched = window.clone();
            window.on_window_event(move |event| {
                if let WindowEvent::Resized(_) = event {
                    let maximized = watched.is_maximized().unwrap_or(false);
                    let _ = handle.emit("charon://maximized", maximized);
                }
            });

            let show_item = MenuItem::with_id(app, "show", "显示主窗口", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "退出 Charon", true, None::<&str>)?;
            let tray_menu = Menu::with_items(app, &[&show_item, &quit_item])?;
            let mut tray = TrayIconBuilder::new()
                .menu(&tray_menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => show_main(app),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_main(tray.app_handle());
                    }
                });
            if let Some(icon) = app.default_window_icon() {
                tray = tray.icon(icon.clone());
            }
            tray.build(app)?;

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Charon");
}
