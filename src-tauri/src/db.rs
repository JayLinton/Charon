use rusqlite::{params, Connection, OptionalExtension, Row};
use serde::{Deserialize, Serialize};
use std::path::Path;

const SCHEMA: &str = r#"
CREATE TABLE IF NOT EXISTS hosts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  host TEXT NOT NULL,
  port INTEGER NOT NULL DEFAULT 22,
  username TEXT NOT NULL,
  protocol TEXT NOT NULL DEFAULT 'ssh',
  auth_method TEXT NOT NULL DEFAULT 'password',
  key_path TEXT NOT NULL DEFAULT '',
  jump_host_id INTEGER NOT NULL DEFAULT 0,
  group_name TEXT NOT NULL DEFAULT '未分组',
  tags TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  os TEXT NOT NULL DEFAULT 'ubuntu',
  status TEXT NOT NULL DEFAULT 'idle',
  sort INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_connected_at TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS host_keys (
  host TEXT NOT NULL,
  port INTEGER NOT NULL,
  key_type TEXT NOT NULL,
  fingerprint TEXT NOT NULL,
  public_key TEXT NOT NULL DEFAULT '',
  trusted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (host, port, key_type)
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS forward_rules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL DEFAULT 'local',
  local_host TEXT NOT NULL DEFAULT '127.0.0.1',
  local_port INTEGER NOT NULL,
  remote_host TEXT NOT NULL,
  remote_port INTEGER NOT NULL,
  host_id INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_hosts_sort ON hosts(sort, id);
"#;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HostInput {
    pub name: Option<String>,
    pub host: String,
    pub port: Option<u16>,
    pub username: Option<String>,
    pub protocol: Option<String>,
    pub auth_method: Option<String>,
    pub key_path: Option<String>,
    pub jump_host_id: Option<String>,
    pub group: Option<String>,
    pub tags: Option<String>,
    pub note: Option<String>,
    pub secret: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HostDto {
    pub id: String,
    pub name: String,
    pub ip: String,
    pub port: u16,
    pub user: String,
    pub protocol: String,
    pub auth_method: String,
    pub key_path: String,
    pub jump_host_id: String,
    pub group: String,
    pub tags: String,
    pub tag: String,
    pub note: String,
    pub os: String,
    pub status: String,
    pub lat: i64,
    pub key: String,
    pub updated_at: String,
    pub last_connected_at: String,
    #[serde(default)]
    pub has_secret: bool,
}

fn text(value: Option<&String>) -> String {
    value.map(|s| s.trim().to_string()).unwrap_or_default()
}

fn non_empty(value: Option<&String>) -> Option<String> {
    value
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
}

fn validate(input: &HostInput) -> Result<(String, String, u16, String), String> {
    let host = input.host.trim().to_string();
    if host.is_empty() {
        return Err("主机地址不能为空".into());
    }
    let port = input.port.unwrap_or(22);
    if port == 0 {
        return Err("端口必须在 1-65535 之间".into());
    }
    let username = text(input.username.as_ref());
    if username.is_empty() {
        return Err("用户名不能为空".into());
    }
    let name = non_empty(input.name.as_ref()).unwrap_or_else(|| host.clone());
    Ok((name, host, port, username))
}

fn map_row(row: &Row) -> rusqlite::Result<HostDto> {
    let id: i64 = row.get(0)?;
    let tags: String = row.get(8)?;
    let jump_id: i64 = row.get(13)?;
    Ok(HostDto {
        id: id.to_string(),
        name: row.get(1)?,
        ip: row.get(2)?,
        port: row.get::<_, i64>(3)? as u16,
        user: row.get(4)?,
        protocol: row.get(5)?,
        auth_method: row.get(6)?,
        group: row.get(7)?,
        key_path: row.get(12)?,
        jump_host_id: if jump_id > 0 {
            jump_id.to_string()
        } else {
            String::new()
        },
        tags: tags.clone(),
        tag: tags,
        note: row.get(9)?,
        os: row.get(10)?,
        status: row.get(11)?,
        lat: 0,
        key: String::new(),
        updated_at: row.get(14)?,
        last_connected_at: row.get(15)?,
        has_secret: false,
    })
}

const SELECT: &str = "SELECT id,name,host,port,username,protocol,auth_method,group_name,tags,note,os,status,key_path,jump_host_id,updated_at,last_connected_at FROM hosts";

pub fn open(path: &Path) -> Result<Connection, String> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let conn = Connection::open(path).map_err(|e| e.to_string())?;
    conn.pragma_update(None, "foreign_keys", "ON")
        .map_err(|e| e.to_string())?;
    conn.pragma_update(None, "journal_mode", "WAL")
        .map_err(|e| e.to_string())?;
    migrate(&conn)?;
    crate::p0::migrate(&conn)?;
    backup_once(&conn, path);
    Ok(conn)
}

// Keep a small rolling backup of the live database. This runs after migrations, so a
// bad manual restore or a failed upgrade still leaves the last ten startup snapshots
// available next to the database.
fn backup_once(conn: &Connection, path: &Path) {
    if !path.exists() {
        return;
    }
    let dir = match path.parent() {
        Some(parent) => parent.join("backups"),
        None => return,
    };
    if std::fs::create_dir_all(&dir).is_err() {
        return;
    }
    let stamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    let target = dir.join(format!("charon-{}.db", stamp));
    let target_str = target.to_string_lossy().to_string();
    if conn.execute("VACUUM INTO ?1", [&target_str]).is_err() {
        return;
    }
    let mut files = std::fs::read_dir(&dir)
        .map(|rd| {
            rd.filter_map(Result::ok)
                .map(|e| e.path())
                .filter(|p| p.extension().and_then(|x| x.to_str()) == Some("db"))
                .collect::<Vec<_>>()
        })
        .unwrap_or_default();
    files.sort();
    while files.len() > 10 {
        if let Some(old) = files.first() {
            let _ = std::fs::remove_file(old);
        }
        files.remove(0);
    }
}

pub fn migrate(conn: &Connection) -> Result<(), String> {
    conn.execute_batch(SCHEMA).map_err(|e| e.to_string())?;
    let columns = conn
        .prepare("PRAGMA table_info(hosts)")
        .map_err(|e| e.to_string())?
        .query_map([], |row| row.get::<_, String>(1))
        .map_err(|e| e.to_string())?
        .filter_map(Result::ok)
        .collect::<Vec<_>>();
    if !columns.iter().any(|name| name == "key_path") {
        conn.execute(
            "ALTER TABLE hosts ADD COLUMN key_path TEXT NOT NULL DEFAULT ''",
            [],
        )
        .map_err(|e| e.to_string())?;
    }
    if !columns.iter().any(|name| name == "jump_host_id") {
        conn.execute(
            "ALTER TABLE hosts ADD COLUMN jump_host_id INTEGER NOT NULL DEFAULT 0",
            [],
        )
        .map_err(|e| e.to_string())?;
    }
    if !columns.iter().any(|name| name == "last_connected_at") {
        conn.execute(
            "ALTER TABLE hosts ADD COLUMN last_connected_at TEXT NOT NULL DEFAULT ''",
            [],
        )
        .map_err(|e| e.to_string())?;
    }
    let key_columns = conn
        .prepare("PRAGMA table_info(host_keys)")
        .map_err(|e| e.to_string())?
        .query_map([], |row| row.get::<_, String>(1))
        .map_err(|e| e.to_string())?
        .filter_map(Result::ok)
        .collect::<Vec<_>>();
    if !key_columns.iter().any(|name| name == "public_key") {
        conn.execute(
            "ALTER TABLE host_keys ADD COLUMN public_key TEXT NOT NULL DEFAULT ''",
            [],
        )
        .map_err(|e| e.to_string())?;
    }
    Ok(())
}

pub fn list(conn: &Connection) -> Result<Vec<HostDto>, String> {
    let mut stmt = conn
        .prepare(&format!("{SELECT} ORDER BY sort, id"))
        .map_err(|e| e.to_string())?;
    let rows = stmt.query_map([], map_row).map_err(|e| e.to_string())?;
    rows.collect::<rusqlite::Result<Vec<_>>>()
        .map_err(|e| e.to_string())
}

pub fn reorder(conn: &Connection, ids: &[String]) -> Result<(), String> {
    let tx = conn.unchecked_transaction().map_err(|e| e.to_string())?;
    for (i, id) in ids.iter().enumerate() {
        tx.execute(
            "UPDATE hosts SET sort=?1 WHERE id=?2",
            params![i as i64, id],
        )
        .map_err(|e| e.to_string())?;
    }
    tx.commit().map_err(|e| e.to_string())
}

pub fn get(conn: &Connection, id: i64) -> Result<Option<HostDto>, String> {
    conn.query_row(&format!("{SELECT} WHERE id=?1"), params![id], map_row)
        .optional()
        .map_err(|e| e.to_string())
}

fn requested_jump(input: &HostInput) -> i64 {
    input
        .jump_host_id
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty() && *value != "0")
        .and_then(|value| value.parse::<i64>().ok())
        .unwrap_or(0)
}

fn validate_jump(conn: &Connection, self_id: i64, jump_id: i64) -> Result<(), String> {
    if jump_id <= 0 {
        return Ok(());
    }
    if jump_id == self_id {
        return Err("跳板机不能选择当前主机".into());
    }

    let mut seen = std::collections::HashSet::new();
    if self_id > 0 {
        seen.insert(self_id);
    }
    let mut current = Some(jump_id);
    let mut depth = 0;
    while let Some(id) = current {
        if !seen.insert(id) {
            return Err("跳板机链路存在循环".into());
        }
        depth += 1;
        if depth > 8 {
            return Err("跳板机层级过深（最多 8 级）".into());
        }
        let host = get(conn, id)?.ok_or_else(|| "所选跳板机不存在".to_string())?;
        current = host
            .jump_host_id
            .trim()
            .parse::<i64>()
            .ok()
            .filter(|value| *value > 0);
    }
    Ok(())
}

pub fn create(conn: &Connection, input: &HostInput) -> Result<HostDto, String> {
    let (name, host, port, username) = validate(input)?;
    let jump_id = requested_jump(input);
    validate_jump(conn, 0, jump_id)?;
    let next_sort: i64 = conn
        .query_row("SELECT COALESCE(MAX(sort),0)+1 FROM hosts", [], |r| {
            r.get(0)
        })
        .map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO hosts(name,host,port,username,protocol,auth_method,group_name,tags,note,os,sort,key_path,jump_host_id)
         VALUES(?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13)",
        params![
            name,
            host,
            port,
            username,
            non_empty(input.protocol.as_ref()).unwrap_or_else(|| "ssh".into()),
            non_empty(input.auth_method.as_ref()).unwrap_or_else(|| "password".into()),
            non_empty(input.group.as_ref()).unwrap_or_else(|| "未分组".into()),
            text(input.tags.as_ref()),
            text(input.note.as_ref()),
            "",
            next_sort,
            text(input.key_path.as_ref()),
            jump_id,
        ],
    )
    .map_err(|e| e.to_string())?;
    let id = conn.last_insert_rowid();
    get(conn, id)?.ok_or_else(|| "创建后无法读取主机".into())
}

pub fn update(conn: &Connection, id: i64, input: &HostInput) -> Result<HostDto, String> {
    if get(conn, id)?.is_none() {
        return Err("主机不存在".into());
    }
    let (name, host, port, username) = validate(input)?;
    let jump_id = requested_jump(input);
    validate_jump(conn, id, jump_id)?;
    conn.execute(
        "UPDATE hosts SET name=?1,host=?2,port=?3,username=?4,protocol=?5,auth_method=?6,
         group_name=?7,tags=?8,note=?9,key_path=?10,jump_host_id=?11,updated_at=CURRENT_TIMESTAMP WHERE id=?12",
        params![
            name,
            host,
            port,
            username,
            non_empty(input.protocol.as_ref()).unwrap_or_else(|| "ssh".into()),
            non_empty(input.auth_method.as_ref()).unwrap_or_else(|| "password".into()),
            non_empty(input.group.as_ref()).unwrap_or_else(|| "未分组".into()),
            text(input.tags.as_ref()),
            text(input.note.as_ref()),
            text(input.key_path.as_ref()),
            jump_id,
            id,
        ],
    )
    .map_err(|e| e.to_string())?;
    get(conn, id)?.ok_or_else(|| "更新后无法读取主机".into())
}

pub fn delete(conn: &Connection, id: i64) -> Result<(), String> {
    let endpoint: Option<(String, u16)> = conn
        .query_row(
            "SELECT host, port FROM hosts WHERE id=?1",
            params![id],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )
        .ok();
    conn.execute(
        "UPDATE hosts SET jump_host_id=0 WHERE jump_host_id=?1",
        params![id],
    )
    .map_err(|e| e.to_string())?;
    let changed = conn
        .execute("DELETE FROM hosts WHERE id=?1", params![id])
        .map_err(|e| e.to_string())?;
    if changed == 0 {
        return Err("主机不存在".into());
    }
    if let Some((host, port)) = endpoint {
        conn.execute(
            "DELETE FROM host_keys WHERE host=?1 AND port=?2",
            params![host, port],
        )
        .map_err(|e| e.to_string())?;
    }
    Ok(())
}

pub fn set_host_os(conn: &Connection, id: i64, os: &str) -> Result<(), String> {
    conn.execute("UPDATE hosts SET os=?1 WHERE id=?2", params![os, id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

pub fn mark_connected(conn: &Connection, id: i64) -> Result<(), String> {
    conn.execute(
        "UPDATE hosts SET last_connected_at=CURRENT_TIMESTAMP WHERE id=?1",
        params![id],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

pub fn list_host_keys(
    conn: &Connection,
    host: &str,
    port: u16,
) -> Result<Vec<(String, String)>, String> {
    let mut stmt = conn
        .prepare("SELECT key_type, fingerprint FROM host_keys WHERE host=?1 AND port=?2")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(params![host, port], |row| {
            Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?))
        })
        .map_err(|e| e.to_string())?;
    rows.collect::<rusqlite::Result<Vec<_>>>()
        .map_err(|e| e.to_string())
}

pub fn trust_host_key(
    conn: &Connection,
    host: &str,
    port: u16,
    key_type: &str,
    fingerprint: &str,
    public_key: &str,
) -> Result<(), String> {
    conn.execute(
        "INSERT INTO host_keys(host,port,key_type,fingerprint,public_key,trusted_at)
         VALUES(?1,?2,?3,?4,?5,CURRENT_TIMESTAMP)
         ON CONFLICT(host,port,key_type) DO UPDATE SET
           fingerprint=excluded.fingerprint, public_key=excluded.public_key,
           trusted_at=CURRENT_TIMESTAMP",
        params![host, port, key_type, fingerprint, public_key],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ForwardRuleInput {
    pub kind: Option<String>,
    pub local_host: Option<String>,
    pub local_port: u16,
    pub remote_host: String,
    pub remote_port: u16,
    pub host_id: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ForwardRuleDto {
    pub id: String,
    pub kind: String,
    pub local_host: String,
    pub local_port: u16,
    pub remote_host: String,
    pub remote_port: u16,
    pub host_id: String,
    pub host_name: String,
}

pub fn get_setting(conn: &Connection, key: &str) -> Result<Option<String>, String> {
    conn.query_row(
        "SELECT value FROM settings WHERE key=?1",
        params![key],
        |row| row.get(0),
    )
    .optional()
    .map_err(|e| e.to_string())
}

pub fn set_setting(conn: &Connection, key: &str, value: &str) -> Result<(), String> {
    conn.execute(
        "INSERT INTO settings(key,value) VALUES(?1,?2)
         ON CONFLICT(key) DO UPDATE SET value=excluded.value",
        params![key, value],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct KnownHost {
    pub host: String,
    pub port: u16,
    pub key_type: String,
    pub fingerprint: String,
    pub public_key: String,
    pub trusted_at: String,
}

pub fn list_known_hosts(conn: &Connection) -> Result<Vec<KnownHost>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT host,port,key_type,fingerprint,public_key,trusted_at
             FROM host_keys ORDER BY host,port,key_type",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| {
            Ok(KnownHost {
                host: row.get(0)?,
                port: row.get::<_, i64>(1)? as u16,
                key_type: row.get(2)?,
                fingerprint: row.get(3)?,
                public_key: row.get(4)?,
                trusted_at: row.get(5)?,
            })
        })
        .map_err(|e| e.to_string())?;
    rows.collect::<rusqlite::Result<Vec<_>>>()
        .map_err(|e| e.to_string())
}

pub fn delete_known_host(
    conn: &Connection,
    host: &str,
    port: u16,
    key_type: &str,
) -> Result<(), String> {
    conn.execute(
        "DELETE FROM host_keys WHERE host=?1 AND port=?2 AND key_type=?3",
        params![host, port, key_type],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[cfg(test)]
pub fn seed(conn: &Connection) -> Result<(), String> {
    let count: i64 = conn
        .query_row("SELECT COUNT(*) FROM hosts", [], |r| r.get(0))
        .map_err(|e| e.to_string())?;
    if count > 0 {
        return Ok(());
    }
    let rows: [(&str, &str, u16, &str, &str, &str, &str, &str); 7] = [
        (
            "web-01.edge",
            "10.24.8.11",
            22,
            "root",
            "生产",
            "nginx",
            "ubuntu",
            "live",
        ),
        (
            "web-02.edge",
            "10.24.8.12",
            22,
            "root",
            "生产",
            "nginx",
            "ubuntu",
            "live",
        ),
        (
            "db-primary",
            "10.24.8.40",
            22,
            "root",
            "生产",
            "postgres",
            "debian",
            "idle",
        ),
        (
            "stg-api",
            "10.24.9.21",
            22,
            "deploy",
            "预发",
            "k8s",
            "centos",
            "off",
        ),
        (
            "stg-worker",
            "10.24.9.22",
            22,
            "deploy",
            "预发",
            "k8s",
            "centos",
            "idle",
        ),
        (
            "nas.local",
            "192.168.1.8",
            22,
            "ferry",
            "本机",
            "sftp",
            "debian",
            "live",
        ),
        (
            "rpi-4",
            "192.168.1.12",
            22,
            "pi",
            "本机",
            "",
            "raspberrypi",
            "idle",
        ),
    ];
    for (i, (name, host, port, user, group, tags, os, status)) in rows.iter().enumerate() {
        let input = HostInput {
            name: Some((*name).into()),
            host: (*host).into(),
            port: Some(*port),
            username: Some((*user).into()),
            protocol: Some("ssh".into()),
            auth_method: Some("password".into()),
            key_path: None,
            jump_host_id: None,
            group: Some((*group).into()),
            tags: Some((*tags).into()),
            note: Some("初始示例主机，可编辑或删除".into()),
            secret: None,
        };
        let dto = create(conn, &input)?;
        conn.execute(
            "UPDATE hosts SET os=?1,status=?2,sort=?3,created_at=datetime('now',?4),updated_at=datetime('now',?4) WHERE id=?5",
            params![
                os,
                status,
                i as i64,
                format!("-{} days", 7 - i),
                dto.id.parse::<i64>().unwrap_or(0)
            ],
        )
        .map_err(|e| e.to_string())?;
    }
    Ok(())
}

const FORWARD_SELECT: &str =
    "SELECT f.id,f.kind,f.local_host,f.local_port,f.remote_host,f.remote_port,f.host_id,h.name
     FROM forward_rules f LEFT JOIN hosts h ON h.id=f.host_id";

fn map_forward(row: &Row) -> rusqlite::Result<ForwardRuleDto> {
    let host_id: i64 = row.get(6)?;
    Ok(ForwardRuleDto {
        id: row.get::<_, i64>(0)?.to_string(),
        kind: row.get(1)?,
        local_host: row.get(2)?,
        local_port: row.get::<_, i64>(3)? as u16,
        remote_host: row.get(4)?,
        remote_port: row.get::<_, i64>(5)? as u16,
        host_id: host_id.to_string(),
        host_name: row.get(7)?,
    })
}

pub fn list_forward_rules(conn: &Connection) -> Result<Vec<ForwardRuleDto>, String> {
    let mut stmt = conn
        .prepare(&format!("{FORWARD_SELECT} ORDER BY f.id"))
        .map_err(|e| e.to_string())?;
    let rows = stmt.query_map([], map_forward).map_err(|e| e.to_string())?;
    rows.collect::<rusqlite::Result<Vec<_>>>()
        .map_err(|e| e.to_string())
}

pub fn get_forward_rule(conn: &Connection, id: i64) -> Result<Option<ForwardRuleDto>, String> {
    conn.query_row(
        &format!("{FORWARD_SELECT} WHERE f.id=?1"),
        params![id],
        map_forward,
    )
    .optional()
    .map_err(|e| e.to_string())
}

pub fn create_forward_rule(
    conn: &Connection,
    input: &ForwardRuleInput,
) -> Result<ForwardRuleDto, String> {
    let kind = input.kind.as_deref().unwrap_or("local").trim().to_string();
    if !matches!(kind.as_str(), "local" | "remote" | "dynamic") {
        return Err("不支持的转发类型".into());
    }
    let mut local_host = input
        .local_host
        .as_deref()
        .unwrap_or("127.0.0.1")
        .trim()
        .to_string();
    if local_host.is_empty() || local_host == "localhost" {
        local_host = "127.0.0.1".into();
    }
    if kind != "remote" && local_host != "127.0.0.1" {
        return Err("本地监听地址仅支持 127.0.0.1".into());
    }
    if input.local_port == 0 {
        return Err("本地端口必须在 1-65535 之间".into());
    }
    let mut remote_host = input.remote_host.trim().to_string();
    let remote_port = if kind == "dynamic" {
        remote_host = "socks5".into();
        0
    } else {
        input.remote_port
    };
    if kind != "dynamic" {
        if remote_host.is_empty() {
            return Err("远端地址不能为空".into());
        }
        if remote_port == 0 {
            return Err("远端端口必须在 1-65535 之间".into());
        }
    }
    if kind == "remote" && remote_host != "127.0.0.1" && remote_host != "0.0.0.0" {
        return Err("远端绑定地址仅支持 127.0.0.1 或 0.0.0.0".into());
    }
    let host_id = input
        .host_id
        .trim()
        .parse::<i64>()
        .map_err(|_| "请选择经由主机".to_string())?;
    if get(conn, host_id)?.is_none() {
        return Err("经由主机不存在".into());
    }
    conn.execute(
        "INSERT INTO forward_rules(kind,local_host,local_port,remote_host,remote_port,host_id)
         VALUES(?1,?2,?3,?4,?5,?6)",
        params![
            kind,
            local_host,
            input.local_port as i64,
            remote_host,
            input.remote_port as i64,
            host_id
        ],
    )
    .map_err(|e| e.to_string())?;
    let id = conn.last_insert_rowid();
    get_forward_rule(conn, id)?.ok_or_else(|| "创建后无法读取规则".into())
}

pub fn delete_forward_rule(conn: &Connection, id: i64) -> Result<(), String> {
    let changed = conn
        .execute("DELETE FROM forward_rules WHERE id=?1", params![id])
        .map_err(|e| e.to_string())?;
    if changed == 0 {
        return Err("规则不存在".into());
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn input(name: &str) -> HostInput {
        HostInput {
            name: Some(name.into()),
            host: "127.0.0.1".into(),
            port: Some(2222),
            username: Some("ops".into()),
            protocol: Some("ssh".into()),
            auth_method: Some("password".into()),
            key_path: None,
            jump_host_id: None,
            group: Some("测试".into()),
            tags: Some("ci".into()),
            note: Some("note".into()),
            secret: None,
        }
    }

    #[test]
    fn seeds_and_crud() {
        let conn = Connection::open_in_memory().unwrap();
        migrate(&conn).unwrap();
        seed(&conn).unwrap();
        assert_eq!(list(&conn).unwrap().len(), 7);

        let created = create(&conn, &input("新建")).unwrap();
        assert_eq!(created.port, 2222);
        assert_eq!(list(&conn).unwrap().len(), 8);

        let mut changed = input("改名");
        changed.port = Some(2200);
        let updated = update(&conn, created.id.parse().unwrap(), &changed).unwrap();
        assert_eq!(updated.name, "改名");
        assert_eq!(updated.port, 2200);

        conn.execute(
            "INSERT INTO host_keys(host,port,key_type,fingerprint,trusted_at) VALUES(?1,?2,?3,?4,?5)",
            params!["127.0.0.1", 2200, "ssh-ed25519", "SHA256:test", "now"],
        )
        .unwrap();
        delete(&conn, created.id.parse().unwrap()).unwrap();
        assert_eq!(list(&conn).unwrap().len(), 7);
        let keys: i64 = conn
            .query_row("SELECT COUNT(*) FROM host_keys", [], |row| row.get(0))
            .unwrap();
        assert_eq!(keys, 0);
    }

    #[test]
    fn rejects_bad_input() {
        let conn = Connection::open_in_memory().unwrap();
        migrate(&conn).unwrap();
        let mut bad = input("x");
        bad.host = "  ".into();
        assert!(create(&conn, &bad).is_err());
        let mut bad = input("x");
        bad.port = Some(0);
        assert!(create(&conn, &bad).is_err());
        let mut bad = input("x");
        bad.username = Some("".into());
        assert!(create(&conn, &bad).is_err());
    }

    #[test]
    fn forwards_crud_and_validation() {
        let conn = Connection::open_in_memory().unwrap();
        migrate(&conn).unwrap();
        seed(&conn).unwrap();
        let host = list(&conn).unwrap().first().cloned().unwrap();
        let rule = create_forward_rule(
            &conn,
            &ForwardRuleInput {
                kind: Some("local".into()),
                local_host: Some("127.0.0.1".into()),
                local_port: 18080,
                remote_host: "127.0.0.1".into(),
                remote_port: 9000,
                host_id: host.id.clone(),
            },
        )
        .unwrap();
        assert_eq!(rule.local_port, 18080);
        assert_eq!(list_forward_rules(&conn).unwrap().len(), 1);
        assert_eq!(rule.host_name, host.name);

        let mut bad = ForwardRuleInput {
            kind: Some("bogus".into()),
            local_host: Some("127.0.0.1".into()),
            local_port: 18081,
            remote_host: "127.0.0.1".into(),
            remote_port: 9000,
            host_id: host.id.clone(),
        };
        assert!(create_forward_rule(&conn, &bad).is_err());
        bad.kind = Some("local".into());
        bad.local_host = Some("0.0.0.0".into());
        assert!(create_forward_rule(&conn, &bad).is_err());

        let remote = ForwardRuleInput {
            kind: Some("remote".into()),
            local_host: Some("127.0.0.1".into()),
            local_port: 9001,
            remote_host: "127.0.0.1".into(),
            remote_port: 19001,
            host_id: host.id.clone(),
        };
        let remote_rule = create_forward_rule(&conn, &remote).unwrap();
        assert_eq!(remote_rule.kind, "remote");
        let dynamic = ForwardRuleInput {
            kind: Some("dynamic".into()),
            local_host: Some("127.0.0.1".into()),
            local_port: 19080,
            remote_host: "ignored".into(),
            remote_port: 1,
            host_id: host.id.clone(),
        };
        let dynamic_rule = create_forward_rule(&conn, &dynamic).unwrap();
        assert_eq!(dynamic_rule.remote_host, "socks5");
        delete_forward_rule(&conn, remote_rule.id.parse().unwrap()).unwrap();
        delete_forward_rule(&conn, dynamic_rule.id.parse().unwrap()).unwrap();

        delete_forward_rule(&conn, rule.id.parse().unwrap()).unwrap();
        assert!(list_forward_rules(&conn).unwrap().is_empty());
    }

    #[test]
    fn allows_jump_chain_and_rejects_cycle() {
        let conn = Connection::open_in_memory().unwrap();
        migrate(&conn).unwrap();
        seed(&conn).unwrap();
        let jump = create(&conn, &input("jump")).unwrap();
        let other = create(&conn, &input("other")).unwrap();
        let mut target_input = input("target");
        target_input.jump_host_id = Some(jump.id.clone());
        let _target = create(&conn, &target_input).unwrap();

        let mut chained = input("jump-edited");
        chained.jump_host_id = Some(other.id.clone());
        update(&conn, jump.id.parse().unwrap(), &chained).unwrap();

        let mut first = input("cycle-a");
        first.jump_host_id = Some(other.id.clone());
        let first = create(&conn, &first).unwrap();
        let mut second = input("cycle-b");
        second.jump_host_id = Some(first.id.clone());
        let second = create(&conn, &second).unwrap();
        let mut loop_input = input("cycle-a");
        loop_input.jump_host_id = Some(second.id.clone());
        assert!(update(&conn, first.id.parse().unwrap(), &loop_input).is_err());
    }

    #[test]
    fn stores_and_lists_known_hosts() {
        let conn = Connection::open_in_memory().unwrap();
        migrate(&conn).unwrap();
        trust_host_key(
            &conn,
            "example.com",
            22,
            "ssh-ed25519",
            "SHA256:abc",
            "ssh-ed25519 AAAA",
        )
        .unwrap();
        let rows = list_known_hosts(&conn).unwrap();
        assert_eq!(rows.len(), 1);
        assert_eq!(rows[0].host, "example.com");
        assert_eq!(rows[0].public_key, "ssh-ed25519 AAAA");
        delete_known_host(&conn, "example.com", 22, "ssh-ed25519").unwrap();
        assert!(list_known_hosts(&conn).unwrap().is_empty());
    }
}
