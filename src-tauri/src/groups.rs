use rusqlite::params;
use serde::Serialize;
use tauri::State;

use crate::db;
use crate::host_commands::DbState;

#[derive(Serialize)]
pub struct GroupInfo {
    pub name: String,
    pub count: i64,
}

fn custom_groups(conn: &rusqlite::Connection) -> Vec<String> {
    db::get_setting(conn, "host_groups")
        .ok()
        .flatten()
        .and_then(|raw| serde_json::from_str::<Vec<String>>(&raw).ok())
        .unwrap_or_default()
}

fn save_custom(conn: &rusqlite::Connection, groups: &[String]) -> Result<(), String> {
    db::set_setting(
        conn,
        "host_groups",
        &serde_json::to_string(groups).map_err(|e| e.to_string())?,
    )
}

#[tauri::command]
pub fn list_groups(state: State<'_, DbState>) -> Result<Vec<GroupInfo>, String> {
    let conn = state.db.lock().map_err(|_| "数据库繁忙".to_string())?;
    let mut rows: Vec<GroupInfo> = Vec::new();
    let mut stmt = conn
        .prepare("SELECT group_name, COUNT(*) FROM hosts GROUP BY group_name")
        .map_err(|e| e.to_string())?;
    let found = stmt
        .query_map([], |row| {
            Ok(GroupInfo {
                name: row.get(0)?,
                count: row.get(1)?,
            })
        })
        .map_err(|e| e.to_string())?;
    for item in found.flatten() {
        rows.push(item);
    }
    for name in custom_groups(&conn) {
        if name != "未分组" && !rows.iter().any(|g| g.name == name) {
            rows.push(GroupInfo { name, count: 0 });
        }
    }
    rows.retain(|g| g.name != "未分组");
    let order = ["生产", "预发", "本机"];
    rows.sort_by(|a, b| {
        let ai = order.iter().position(|x| *x == a.name).unwrap_or(99);
        let bi = order.iter().position(|x| *x == b.name).unwrap_or(99);
        ai.cmp(&bi)
            .then_with(|| (a.name == "未分组").cmp(&(b.name == "未分组")))
            .then_with(|| a.name.cmp(&b.name))
    });
    Ok(rows)
}

#[tauri::command]
pub fn create_group(state: State<'_, DbState>, name: String) -> Result<(), String> {
    let name = name.trim();
    if name.is_empty() {
        return Err("请输入分组名称".into());
    }
    if name == "未分组" {
        return Err("“未分组”是系统分组，不能创建".into());
    }
    let conn = state.db.lock().map_err(|_| "数据库繁忙".to_string())?;
    let exists: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM hosts WHERE group_name=?1",
            params![name],
            |row| row.get(0),
        )
        .map_err(|e| e.to_string())?;
    if exists > 0 || custom_groups(&conn).iter().any(|g| g == name) {
        return Err("分组已存在".into());
    }
    let mut groups = custom_groups(&conn);
    groups.push(name.to_string());
    save_custom(&conn, &groups)
}

#[tauri::command]
pub fn rename_group(
    state: State<'_, DbState>,
    old_name: String,
    new_name: String,
) -> Result<(), String> {
    let new_name = new_name.trim();
    if new_name.is_empty() {
        return Err("请输入分组名称".into());
    }
    if old_name == "未分组" || new_name == "未分组" {
        return Err("“未分组”是系统分组，不能编辑".into());
    }
    if new_name == old_name {
        return Ok(());
    }
    let conn = state.db.lock().map_err(|_| "数据库繁忙".to_string())?;
    let duplicate: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM hosts WHERE group_name=?1",
            params![new_name],
            |row| row.get(0),
        )
        .map_err(|e| e.to_string())?;
    if duplicate > 0 {
        return Err("分组已存在".into());
    }
    conn.execute(
        "UPDATE hosts SET group_name=?1 WHERE group_name=?2",
        params![new_name, old_name],
    )
    .map_err(|e| e.to_string())?;
    let mut groups = custom_groups(&conn);
    groups.retain(|g| g != &old_name && g != new_name);
    groups.push(new_name.to_string());
    save_custom(&conn, &groups)
}

#[tauri::command]
pub fn delete_group(state: State<'_, DbState>, name: String) -> Result<(), String> {
    if name == "未分组" {
        return Err("“未分组”是系统分组，不能删除".into());
    }
    let conn = state.db.lock().map_err(|_| "数据库繁忙".to_string())?;
    conn.execute(
        "UPDATE hosts SET group_name='未分组' WHERE group_name=?1",
        params![name],
    )
    .map_err(|e| e.to_string())?;
    let mut groups = custom_groups(&conn);
    groups.retain(|g| g != &name);
    save_custom(&conn, &groups)
}
