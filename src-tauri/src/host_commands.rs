use std::sync::Mutex;

use rusqlite::Connection;
use tauri::State;

use crate::db::{self, HostDto, HostInput};
use crate::logging;
use crate::secrets;

const REVEAL_PASSWORD_SETTING: &str = "reveal_host_password";
const CONFIRM_DANGEROUS_SETTING: &str = "confirm_dangerous_actions";

pub struct DbState {
    pub db: Mutex<Connection>,
}

fn lock<'a>(
    state: &'a State<'_, DbState>,
) -> Result<std::sync::MutexGuard<'a, Connection>, String> {
    state.db.lock().map_err(|_| "数据库繁忙".to_string())
}

#[tauri::command]
pub fn list_hosts(state: State<'_, DbState>) -> Result<Vec<HostDto>, String> {
    let conn = lock(&state)?;
    let mut hosts = db::list(&conn)?;
    for host in &mut hosts {
        host.has_secret = host.auth_method == "password" && secrets::has(&host.id);
    }
    Ok(hosts)
}

#[tauri::command]
pub fn create_host(state: State<'_, DbState>, input: HostInput) -> Result<HostDto, String> {
    let conn = lock(&state)?;
    let host = db::create(&conn, &input)?;
    let mut host = host;
    if let Some(secret) = input.secret.as_deref().filter(|s| !s.is_empty()) {
        if let Err(e) = secrets::set(&host.id, secret) {
            let _ = db::delete(&conn, host.id.parse().unwrap_or(0));
            return Err(format!("凭据写入失败：{e}"));
        }
        host.has_secret = true;
    }
    Ok(host)
}

#[tauri::command]
pub fn update_host(
    state: State<'_, DbState>,
    id: String,
    input: HostInput,
) -> Result<HostDto, String> {
    let conn = lock(&state)?;
    let host_id = id.parse::<i64>().map_err(|_| "无效的主机 id".to_string())?;
    let mut host = db::update(&conn, host_id, &input)?;
    match input.secret.as_deref() {
        Some("") => secrets::delete(&host.id)?,
        Some(secret) => secrets::set(&host.id, secret)?,
        None => {}
    }
    host.has_secret = host.auth_method == "password" && secrets::has(&host.id);
    Ok(host)
}

#[tauri::command]
pub fn save_host_secret(
    state: State<'_, DbState>,
    host_id: String,
    secret: String,
) -> Result<(), String> {
    let host_id = host_id
        .parse::<i64>()
        .map_err(|_| "无效的主机 id".to_string())?;
    {
        let conn = lock(&state)?;
        if db::get(&conn, host_id)?.is_none() {
            return Err("主机不存在".into());
        }
    }
    if secret.is_empty() {
        secrets::delete(&host_id.to_string())
    } else {
        secrets::set(&host_id.to_string(), &secret)
    }
}

#[tauri::command]
pub fn get_reveal_password_enabled(state: State<'_, DbState>) -> Result<bool, String> {
    let conn = lock(&state)?;
    Ok(db::get_setting(&conn, REVEAL_PASSWORD_SETTING)?.as_deref() == Some("1"))
}

#[tauri::command]
pub fn set_reveal_password_enabled(state: State<'_, DbState>, enabled: bool) -> Result<(), String> {
    let conn = lock(&state)?;
    db::set_setting(
        &conn,
        REVEAL_PASSWORD_SETTING,
        if enabled { "1" } else { "0" },
    )?;
    logging::warn(format!(
        "安全设置变更：查看已保存密码 = {}",
        if enabled { "开启" } else { "关闭" }
    ));
    Ok(())
}

#[tauri::command]
pub fn get_confirm_dangerous_enabled(state: State<'_, DbState>) -> Result<bool, String> {
    let conn = lock(&state)?;
    Ok(db::get_setting(&conn, CONFIRM_DANGEROUS_SETTING)?
        .as_deref()
        .unwrap_or("1")
        == "1")
}

#[tauri::command]
pub fn set_confirm_dangerous_enabled(
    state: State<'_, DbState>,
    enabled: bool,
) -> Result<(), String> {
    let conn = lock(&state)?;
    db::set_setting(
        &conn,
        CONFIRM_DANGEROUS_SETTING,
        if enabled { "1" } else { "0" },
    )?;
    logging::warn(format!(
        "安全设置变更：危险操作二次确认 = {}",
        if enabled { "开启" } else { "关闭" }
    ));
    Ok(())
}

#[tauri::command]
pub fn get_host_password(state: State<'_, DbState>, id: String) -> Result<String, String> {
    let conn = lock(&state)?;
    if db::get_setting(&conn, REVEAL_PASSWORD_SETTING)?.as_deref() != Some("1") {
        return Err("请先在设置 → 安全中开启「查看已保存的密码」".into());
    }
    let host_id = id.parse::<i64>().map_err(|_| "无效的主机 id".to_string())?;
    let host = db::get(&conn, host_id)?.ok_or_else(|| "主机不存在".to_string())?;
    if host.auth_method != "password" {
        return Err("该主机未使用密码认证".into());
    }
    let secret = secrets::get(&host.id)?.ok_or_else(|| "该主机没有保存密码".to_string())?;
    if secret.is_empty() {
        return Err("该主机没有保存密码".into());
    }
    Ok(secret)
}

#[tauri::command]
pub fn delete_host(state: State<'_, DbState>, id: String) -> Result<(), String> {
    let conn = lock(&state)?;
    let host_id = id.parse::<i64>().map_err(|_| "无效的主机 id".to_string())?;
    db::delete(&conn, host_id)?;
    secrets::delete(&host_id.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn reorder_hosts(state: State<'_, DbState>, ids: Vec<String>) -> Result<(), String> {
    let conn = lock(&state)?;
    db::reorder(&conn, &ids)
}
