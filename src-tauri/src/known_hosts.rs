use std::io::Write;

use russh::keys::ssh_key::{HashAlg, PublicKey};
use serde::Serialize;
use tauri::{Manager, State};
use tauri_plugin_dialog::DialogExt;

use crate::db;
use crate::host_commands::DbState;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportResult {
    pub imported: usize,
    pub skipped: usize,
    pub path: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportResult {
    pub exported: usize,
    pub path: String,
}

fn host_port(field: &str) -> Option<(String, u16)> {
    let field = field.trim();
    if field.is_empty() || field.starts_with("|1|") {
        return None;
    }
    if let Some(rest) = field.strip_prefix('[') {
        let end = rest.find(']')?;
        let host = rest[..end].to_string();
        let port = rest[end + 1..]
            .strip_prefix(':')
            .and_then(|p| p.parse::<u16>().ok())
            .unwrap_or(22);
        return if host.is_empty() {
            None
        } else {
            Some((host, port))
        };
    }
    Some((field.to_string(), 22))
}

fn parse_line(line: &str) -> Option<Vec<String>> {
    let line = line.trim();
    if line.is_empty() || line.starts_with('#') || line.starts_with('@') {
        return None;
    }
    let mut parts = line.split_whitespace();
    let hosts = parts.next()?;
    let key_type = parts.next()?;
    let key_data = parts.next()?;
    if key_type.starts_with("ssh-")
        || key_type.starts_with("ecdsa-")
        || key_type == "sk-ssh-ed25519@openssh.com"
    {
        Some(vec![
            hosts.to_string(),
            key_type.to_string(),
            key_data.to_string(),
        ])
    } else {
        None
    }
}

#[tauri::command]
pub fn list_known_hosts(db_state: State<'_, DbState>) -> Result<Vec<db::KnownHost>, String> {
    let conn = db_state.db.lock().map_err(|_| "数据库繁忙".to_string())?;
    db::list_known_hosts(&conn)
}

#[tauri::command]
pub fn delete_known_host(
    db_state: State<'_, DbState>,
    host: String,
    port: u16,
    key_type: String,
) -> Result<(), String> {
    let conn = db_state.db.lock().map_err(|_| "数据库繁忙".to_string())?;
    db::delete_known_host(&conn, &host, port, &key_type)
}

#[tauri::command]
pub async fn import_known_hosts(app: tauri::AppHandle) -> Result<Option<ImportResult>, String> {
    let test_path = if cfg!(debug_assertions) {
        std::env::var("CHARON_TEST_KNOWN_HOSTS_IMPORT")
            .ok()
            .filter(|p| !p.trim().is_empty())
    } else {
        None
    };
    let path = match test_path {
        Some(path) => std::path::PathBuf::from(path),
        None => {
            let Some(picked) = app
                .dialog()
                .file()
                .add_filter("known_hosts", &["known_hosts", "txt", "*"])
                .blocking_pick_file()
            else {
                return Ok(None);
            };
            picked.into_path().map_err(|e| e.to_string())?
        }
    };
    let content = std::fs::read_to_string(&path).map_err(|e| format!("读取文件失败：{e}"))?;

    let db_state = app.state::<DbState>();
    let conn = db_state.db.lock().map_err(|_| "数据库繁忙".to_string())?;
    let mut imported = 0usize;
    let mut skipped = 0usize;
    for line in content.lines() {
        let Some(parts) = parse_line(line) else {
            if !line.trim().is_empty() && !line.trim().starts_with('#') {
                skipped += 1;
            }
            continue;
        };
        let openssh = format!("{} {}", parts[1], parts[2]);
        let Ok(key) = PublicKey::from_openssh(&openssh) else {
            skipped += 1;
            continue;
        };
        let fingerprint = key.fingerprint(HashAlg::Sha256).to_string();
        let public_key = key.to_openssh().unwrap_or(openssh);
        let mut line_imported = false;
        for host in parts[0].split(',') {
            let Some((host, port)) = host_port(host) else {
                continue;
            };
            db::trust_host_key(&conn, &host, port, &parts[1], &fingerprint, &public_key)?;
            line_imported = true;
        }
        if line_imported {
            imported += 1;
        } else {
            skipped += 1;
        }
    }
    Ok(Some(ImportResult {
        imported,
        skipped,
        path: path.display().to_string(),
    }))
}

#[tauri::command]
pub async fn export_known_hosts(app: tauri::AppHandle) -> Result<Option<ExportResult>, String> {
    let db_state = app.state::<DbState>();
    let rows = {
        let conn = db_state.db.lock().map_err(|_| "数据库繁忙".to_string())?;
        db::list_known_hosts(&conn)?
    };
    if rows.is_empty() {
        return Err("没有可导出的已知主机".into());
    }
    let path = {
        let test_path = if cfg!(debug_assertions) {
            std::env::var("CHARON_TEST_KNOWN_HOSTS_EXPORT")
                .ok()
                .filter(|p| !p.trim().is_empty())
        } else {
            None
        };
        if let Some(path) = test_path {
            std::path::PathBuf::from(path)
        } else {
            let Some(picked) = app
                .dialog()
                .file()
                .set_file_name("known_hosts")
                .blocking_save_file()
            else {
                return Ok(None);
            };
            picked.into_path().map_err(|e| e.to_string())?
        }
    };
    let mut body = String::new();
    for row in &rows {
        if row.public_key.trim().is_empty() {
            continue;
        }
        let host = if row.port == 22 {
            row.host.clone()
        } else {
            format!("[{}]:{}", row.host, row.port)
        };
        body.push_str(&format!("{} {}\n", host, row.public_key));
    }
    if body.is_empty() {
        return Err("没有可导出的已知主机".into());
    }
    let mut file = std::fs::File::create(&path).map_err(|e| format!("写入文件失败：{e}"))?;
    file.write_all(body.as_bytes())
        .map_err(|e| format!("写入文件失败：{e}"))?;
    Ok(Some(ExportResult {
        exported: body.lines().count(),
        path: path.display().to_string(),
    }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_host_and_port() {
        assert_eq!(host_port("example.com"), Some(("example.com".into(), 22)));
        assert_eq!(
            host_port("[example.com]:2222"),
            Some(("example.com".into(), 2222))
        );
        assert_eq!(host_port("|1|abc|def"), None);
    }

    #[test]
    fn parses_known_hosts_lines() {
        let parts =
            parse_line("example.com,10.0.0.1 ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIAbc comment")
                .unwrap();
        assert_eq!(parts[0], "example.com,10.0.0.1");
        assert_eq!(parts[1], "ssh-ed25519");
        assert_eq!(parts[2], "AAAAC3NzaC1lZDI1NTE5AAAAIAbc");
        assert!(parse_line("# comment").is_none());
        assert!(parse_line("@cert-authority example.com ssh-ed25519 AAAA").is_none());
        assert!(parse_line("nonsense").is_none());
    }
}
