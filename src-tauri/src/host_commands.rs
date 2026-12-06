use std::sync::Mutex;

use rusqlite::Connection;
use tauri::State;

use crate::db::{self, HostDto, HostInput};
use crate::secrets;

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
