use rusqlite::{params, Connection, OptionalExtension, Row};
use serde::{Deserialize, Serialize};
use tauri::State;

use crate::host_commands::DbState;

const SCHEMA: &str = r#"
CREATE TABLE IF NOT EXISTS quick_commands (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  command TEXT NOT NULL,
  tag TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS snippets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  body TEXT NOT NULL,
  scope TEXT NOT NULL DEFAULT '',
  variables TEXT NOT NULL DEFAULT '',
  revision TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS command_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  command TEXT NOT NULL,
  host_id TEXT NOT NULL DEFAULT '',
  host_name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS host_favorites (
  host_id TEXT PRIMARY KEY
);
"#;

const QUICK_SEED: &[(&str, &str, &str)] = &[
    ("查看 nginx 状态", "systemctl status nginx", "systemd"),
    ("查看磁盘占用", "df -hT | grep -v tmpfs", "磁盘"),
    (
        "内存占用 Top 10",
        "ps aux --sort=-%mem | head -n 11",
        "进程",
    ),
    ("最近登录记录", "last -n 10", "安全"),
    (
        "查看 Docker 容器",
        "docker ps --format 'table {{.Names}}\\t{{.Status}}\\t{{.Ports}}'",
        "docker",
    ),
    ("查看监听端口", "ss -tulpn", "网络"),
];

const SNIPPET_SEED: &[(&str, &str, &str)] = &[
    (
        "deploy-no-downtime",
        "RELEASE=\"{{release}}\"\n\nssh {{env}}-lb \"sudo /usr/local/bin/switch --to $RELEASE\"\nfor h in $(cat /etc/ferry/{{env}}-web.txt); do\n  ssh \"$h\" \"sudo systemctl reload nginx\"\ndone\n\necho \"$RELEASE live\"",
        "production",
    ),
    (
        "tail-by-regex",
        "ssh {{host}} \"journalctl -f -n 0 | grep --line-buffered -E '{{pat}}'\"",
        "any",
    ),
    (
        "cert-renew",
        "certbot renew --cert-name {{domain}} --deploy-hook \"systemctl reload nginx\"",
        "production",
    ),
    (
        "docker-prune-safe",
        "docker image prune -a --filter \"until=168h\"\ndocker builder prune --filter \"until=168h\"",
        "staging",
    ),
];

fn lock<'a>(
    state: &'a State<'_, DbState>,
) -> Result<std::sync::MutexGuard<'a, Connection>, String> {
    state.db.lock().map_err(|_| "数据库繁忙".to_string())
}

fn variables(body: &str) -> String {
    let mut out: Vec<String> = Vec::new();
    let mut rest = body;
    while let Some(start) = rest.find("{{") {
        let after = &rest[start + 2..];
        let Some(end) = after.find("}}") else { break };
        let name = after[..end].trim();
        let valid = !name.is_empty()
            && name
                .chars()
                .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-');
        if valid && !out.iter().any(|v| v == name) {
            out.push(name.to_string());
        }
        rest = &after[end + 2..];
    }
    out.join(",")
}

fn now_tag() -> String {
    let ms = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    format!("{:x}", ms)
}

/// Create P0 tables and seed them the first time the user opens this version.
/// Seeding never touches hosts, credentials or existing rows.
pub fn migrate(conn: &Connection) -> Result<(), String> {
    conn.execute_batch(SCHEMA).map_err(|e| e.to_string())?;
    let quick_count: i64 = conn
        .query_row("SELECT COUNT(*) FROM quick_commands", [], |r| r.get(0))
        .map_err(|e| e.to_string())?;
    if quick_count == 0 {
        for (name, command, tag) in QUICK_SEED {
            conn.execute(
                "INSERT INTO quick_commands(name,command,tag) VALUES(?1,?2,?3)",
                params![name, command, tag],
            )
            .map_err(|e| e.to_string())?;
        }
    }
    let snippet_count: i64 = conn
        .query_row("SELECT COUNT(*) FROM snippets", [], |r| r.get(0))
        .map_err(|e| e.to_string())?;
    if snippet_count == 0 {
        for (name, body, scope) in SNIPPET_SEED {
            conn.execute(
                "INSERT INTO snippets(name,body,scope,variables,revision) VALUES(?1,?2,?3,?4,?5)",
                params![name, body, scope, variables(body), now_tag()],
            )
            .map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct QuickCommandDto {
    pub id: String,
    pub name: String,
    pub command: String,
    pub tag: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QuickCommandInput {
    pub name: String,
    pub command: String,
    pub tag: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SnippetDto {
    pub id: String,
    pub name: String,
    pub body: String,
    pub scope: String,
    pub variables: Vec<String>,
    pub revision: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SnippetInput {
    pub name: String,
    pub body: String,
    pub scope: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HistoryDto {
    pub id: String,
    pub command: String,
    pub host_id: String,
    pub host_name: String,
    pub created_at: String,
}

fn map_quick(row: &Row) -> rusqlite::Result<QuickCommandDto> {
    Ok(QuickCommandDto {
        id: row.get::<_, i64>(0)?.to_string(),
        name: row.get(1)?,
        command: row.get(2)?,
        tag: row.get(3)?,
        updated_at: row.get(4)?,
    })
}

fn map_snippet(row: &Row) -> rusqlite::Result<SnippetDto> {
    let raw: String = row.get(4)?;
    Ok(SnippetDto {
        id: row.get::<_, i64>(0)?.to_string(),
        name: row.get(1)?,
        body: row.get(2)?,
        scope: row.get(3)?,
        variables: raw
            .split(',')
            .map(str::trim)
            .filter(|v| !v.is_empty())
            .map(str::to_string)
            .collect(),
        revision: row.get(5)?,
        updated_at: row.get(6)?,
    })
}

fn map_history(row: &Row) -> rusqlite::Result<HistoryDto> {
    Ok(HistoryDto {
        id: row.get::<_, i64>(0)?.to_string(),
        command: row.get(1)?,
        host_id: row.get(2)?,
        host_name: row.get(3)?,
        created_at: row.get(4)?,
    })
}

fn get_quick(conn: &Connection, id: i64) -> Result<Option<QuickCommandDto>, String> {
    conn.query_row(
        "SELECT id,name,command,tag,updated_at FROM quick_commands WHERE id=?1",
        params![id],
        map_quick,
    )
    .optional()
    .map_err(|e| e.to_string())
}

fn get_snippet(conn: &Connection, id: i64) -> Result<Option<SnippetDto>, String> {
    conn.query_row(
        "SELECT id,name,body,scope,variables,revision,updated_at FROM snippets WHERE id=?1",
        params![id],
        map_snippet,
    )
    .optional()
    .map_err(|e| e.to_string())
}

fn validate_quick(input: &QuickCommandInput) -> Result<(String, String, String), String> {
    let name = input.name.trim().to_string();
    if name.is_empty() {
        return Err("名称不能为空".into());
    }
    let command = input.command.trim().to_string();
    if command.is_empty() {
        return Err("命令不能为空".into());
    }
    Ok((
        name,
        command,
        input.tag.as_deref().unwrap_or("").trim().to_string(),
    ))
}

fn validate_snippet(input: &SnippetInput) -> Result<(String, String, String), String> {
    let name = input.name.trim().to_string();
    if name.is_empty() {
        return Err("名称不能为空".into());
    }
    let body = input.body.trim_end().to_string();
    if body.trim().is_empty() {
        return Err("片段内容不能为空".into());
    }
    Ok((
        name,
        body,
        input.scope.as_deref().unwrap_or("").trim().to_string(),
    ))
}

#[tauri::command]
pub fn list_quick_commands(state: State<'_, DbState>) -> Result<Vec<QuickCommandDto>, String> {
    let conn = lock(&state)?;
    let mut stmt = conn
        .prepare("SELECT id,name,command,tag,updated_at FROM quick_commands ORDER BY id")
        .map_err(|e| e.to_string())?;
    let rows = stmt.query_map([], map_quick).map_err(|e| e.to_string())?;
    rows.collect::<rusqlite::Result<Vec<_>>>()
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn create_quick_command(
    state: State<'_, DbState>,
    input: QuickCommandInput,
) -> Result<QuickCommandDto, String> {
    let (name, command, tag) = validate_quick(&input)?;
    let conn = lock(&state)?;
    conn.execute(
        "INSERT INTO quick_commands(name,command,tag) VALUES(?1,?2,?3)",
        params![name, command, tag],
    )
    .map_err(|e| e.to_string())?;
    get_quick(&conn, conn.last_insert_rowid())?.ok_or_else(|| "创建后无法读取命令".into())
}

#[tauri::command]
pub fn update_quick_command(
    state: State<'_, DbState>,
    id: String,
    input: QuickCommandInput,
) -> Result<QuickCommandDto, String> {
    let row_id: i64 = id.parse().map_err(|_| "无效的命令 id".to_string())?;
    let (name, command, tag) = validate_quick(&input)?;
    let conn = lock(&state)?;
    let changed = conn
        .execute(
            "UPDATE quick_commands SET name=?1,command=?2,tag=?3,updated_at=CURRENT_TIMESTAMP WHERE id=?4",
            params![name, command, tag, row_id],
        )
        .map_err(|e| e.to_string())?;
    if changed == 0 {
        return Err("命令不存在".into());
    }
    get_quick(&conn, row_id)?.ok_or_else(|| "更新后无法读取命令".into())
}

#[tauri::command]
pub fn delete_quick_command(state: State<'_, DbState>, id: String) -> Result<(), String> {
    let row_id: i64 = id.parse().map_err(|_| "无效的命令 id".to_string())?;
    let conn = lock(&state)?;
    let changed = conn
        .execute("DELETE FROM quick_commands WHERE id=?1", params![row_id])
        .map_err(|e| e.to_string())?;
    if changed == 0 {
        return Err("命令不存在".into());
    }
    Ok(())
}

#[tauri::command]
pub fn list_snippets(state: State<'_, DbState>) -> Result<Vec<SnippetDto>, String> {
    let conn = lock(&state)?;
    let mut stmt = conn
        .prepare(
            "SELECT id,name,body,scope,variables,revision,updated_at FROM snippets ORDER BY id",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt.query_map([], map_snippet).map_err(|e| e.to_string())?;
    rows.collect::<rusqlite::Result<Vec<_>>>()
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn create_snippet(
    state: State<'_, DbState>,
    input: SnippetInput,
) -> Result<SnippetDto, String> {
    let (name, body, scope) = validate_snippet(&input)?;
    let rev = now_tag();
    let conn = lock(&state)?;
    conn.execute(
        "INSERT INTO snippets(name,body,scope,variables,revision) VALUES(?1,?2,?3,?4,?5)",
        params![name, body, scope, variables(&body), rev],
    )
    .map_err(|e| e.to_string())?;
    get_snippet(&conn, conn.last_insert_rowid())?.ok_or_else(|| "创建后无法读取片段".into())
}

#[tauri::command]
pub fn update_snippet(
    state: State<'_, DbState>,
    id: String,
    input: SnippetInput,
) -> Result<SnippetDto, String> {
    let row_id: i64 = id.parse().map_err(|_| "无效的片段 id".to_string())?;
    let (name, body, scope) = validate_snippet(&input)?;
    let rev = now_tag();
    let conn = lock(&state)?;
    let changed = conn
        .execute(
            "UPDATE snippets SET name=?1,body=?2,scope=?3,variables=?4,revision=?5,updated_at=CURRENT_TIMESTAMP WHERE id=?6",
            params![name, body, scope, variables(&body), rev, row_id],
        )
        .map_err(|e| e.to_string())?;
    if changed == 0 {
        return Err("片段不存在".into());
    }
    get_snippet(&conn, row_id)?.ok_or_else(|| "更新后无法读取片段".into())
}

#[tauri::command]
pub fn delete_snippet(state: State<'_, DbState>, id: String) -> Result<(), String> {
    let row_id: i64 = id.parse().map_err(|_| "无效的片段 id".to_string())?;
    let conn = lock(&state)?;
    let changed = conn
        .execute("DELETE FROM snippets WHERE id=?1", params![row_id])
        .map_err(|e| e.to_string())?;
    if changed == 0 {
        return Err("片段不存在".into());
    }
    Ok(())
}

#[tauri::command]
pub fn list_command_history(
    state: State<'_, DbState>,
    limit: Option<u32>,
) -> Result<Vec<HistoryDto>, String> {
    let limit = limit.unwrap_or(30).clamp(1, 200) as i64;
    let conn = lock(&state)?;
    let mut stmt = conn
        .prepare(
            "SELECT id,command,host_id,host_name,created_at FROM command_history ORDER BY id DESC LIMIT ?1",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(params![limit], map_history)
        .map_err(|e| e.to_string())?;
    rows.collect::<rusqlite::Result<Vec<_>>>()
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn add_command_history(
    state: State<'_, DbState>,
    command: String,
    host_id: String,
    host_name: String,
) -> Result<HistoryDto, String> {
    let command = command.trim_end_matches(['\r', '\n']).trim().to_string();
    if command.is_empty() {
        return Err("命令不能为空".into());
    }
    let conn = lock(&state)?;
    conn.execute(
        "INSERT INTO command_history(command,host_id,host_name) VALUES(?1,?2,?3)",
        params![command, host_id, host_name],
    )
    .map_err(|e| e.to_string())?;
    let id = conn.last_insert_rowid();
    let _ = conn.execute(
        "DELETE FROM command_history WHERE id NOT IN (SELECT id FROM command_history ORDER BY id DESC LIMIT 500)",
        [],
    );
    conn.query_row(
        "SELECT id,command,host_id,host_name,created_at FROM command_history WHERE id=?1",
        params![id],
        map_history,
    )
    .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn clear_command_history(state: State<'_, DbState>) -> Result<(), String> {
    let conn = lock(&state)?;
    conn.execute("DELETE FROM command_history", [])
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn list_host_favorites(state: State<'_, DbState>) -> Result<Vec<String>, String> {
    let conn = lock(&state)?;
    let mut stmt = conn
        .prepare("SELECT host_id FROM host_favorites ORDER BY host_id")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| row.get::<_, String>(0))
        .map_err(|e| e.to_string())?;
    rows.collect::<rusqlite::Result<Vec<_>>>()
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn set_host_favorite(
    state: State<'_, DbState>,
    host_id: String,
    favorite: bool,
) -> Result<(), String> {
    let id = host_id.trim().to_string();
    if id.is_empty() {
        return Err("无效的主机 id".into());
    }
    let conn = lock(&state)?;
    if favorite {
        conn.execute(
            "INSERT OR IGNORE INTO host_favorites(host_id) VALUES(?1)",
            params![id],
        )
        .map_err(|e| e.to_string())?;
    } else {
        conn.execute("DELETE FROM host_favorites WHERE host_id=?1", params![id])
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}
