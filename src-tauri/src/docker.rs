use std::time::Duration;

use serde::Serialize;
use tauri::State;

use crate::host_commands::DbState;
use crate::ssh::exec_on_host;

const DOCKER_TIMEOUT: Duration = Duration::from_secs(20);

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DockerContainer {
    pub id: String,
    pub name: String,
    pub image: String,
    pub state: String,
    pub status: String,
    pub created: String,
}

fn field(value: &serde_json::Value, key: &str) -> String {
    value
        .get(key)
        .and_then(|v| v.as_str())
        .unwrap_or_default()
        .to_string()
}

fn parse_containers(stdout: &str) -> Result<Vec<DockerContainer>, String> {
    let mut containers = Vec::new();
    for line in stdout.lines() {
        let line = line.trim();
        if line.is_empty() {
            continue;
        }
        let value: serde_json::Value = serde_json::from_str(line)
            .map_err(|error| format!("解析 Docker 容器列表失败：{error}"))?;
        containers.push(DockerContainer {
            id: field(&value, "ID"),
            name: field(&value, "Names"),
            image: field(&value, "Image"),
            state: field(&value, "State").to_lowercase(),
            status: field(&value, "Status"),
            created: field(&value, "CreatedAt"),
        });
    }
    Ok(containers)
}

fn validate_container_id(id: &str) -> Result<(), String> {
    if id.is_empty()
        || id.len() > 64
        || !id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-' || c == '.')
    {
        return Err("无效的容器 ID".into());
    }
    Ok(())
}

#[cfg(debug_assertions)]
fn test_fixture() -> bool {
    std::env::var("CHARON_TEST_DOCKER").is_ok()
}

#[cfg(debug_assertions)]
fn fixture_containers() -> Vec<DockerContainer> {
    vec![
        DockerContainer {
            id: "a1b2c3d4e5f6".into(),
            name: "charon-web".into(),
            image: "nginx:1.27-alpine".into(),
            state: "running".into(),
            status: "Up 2 hours".into(),
            created: "2026-12-05 10:00:00".into(),
        },
        DockerContainer {
            id: "f6e5d4c3b2a1".into(),
            name: "charon-db".into(),
            image: "postgres:16-alpine".into(),
            state: "exited".into(),
            status: "Exited (0) 1 hour ago".into(),
            created: "2026-12-04 09:00:00".into(),
        },
    ]
}

#[tauri::command]
pub async fn docker_list(
    state: State<'_, DbState>,
    host_id: String,
) -> Result<Vec<DockerContainer>, String> {
    #[cfg(debug_assertions)]
    if test_fixture() {
        return Ok(fixture_containers());
    }
    let stdout = exec_on_host(
        &state,
        &host_id,
        "docker ps -a --format '{{json .}}'",
        DOCKER_TIMEOUT,
    )
    .await?;
    parse_containers(&stdout)
}

#[tauri::command]
pub async fn docker_action(
    state: State<'_, DbState>,
    host_id: String,
    container_id: String,
    action: String,
) -> Result<(), String> {
    #[cfg(debug_assertions)]
    if test_fixture() {
        return Ok(());
    }
    validate_container_id(&container_id)?;
    let action = match action.as_str() {
        "start" | "stop" | "restart" => action,
        _ => return Err("不支持的 Docker 操作".into()),
    };
    exec_on_host(
        &state,
        &host_id,
        &format!("docker {action} {container_id}"),
        DOCKER_TIMEOUT,
    )
    .await?;
    Ok(())
}

#[tauri::command]
pub async fn docker_logs(
    state: State<'_, DbState>,
    host_id: String,
    container_id: String,
    tail: Option<u32>,
) -> Result<String, String> {
    #[cfg(debug_assertions)]
    if test_fixture() {
        return Ok("[mock] 2026-12-05T10:00:00Z starting Charon container\n[mock] listening on :80\n[mock] 192.0.2.10 - GET /health 200".into());
    }
    validate_container_id(&container_id)?;
    let tail = tail.unwrap_or(200).clamp(1, 2000);
    exec_on_host(
        &state,
        &host_id,
        &format!("docker logs --tail {tail} {container_id}"),
        DOCKER_TIMEOUT,
    )
    .await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_docker_ps_json_lines() {
        let input = r#"{"ID":"abc123","Names":"app-web","Image":"nginx:1.25","State":"running","Status":"Up 2 hours","CreatedAt":"2026-12-05 10:00:00 +0800 CST"}
{"ID":"def456","Names":"migrate","Image":"node:20","State":"exited","Status":"Exited (0) 3 hours ago","CreatedAt":"2026-12-04 09:00:00 +0800 CST"}"#;
        let rows = parse_containers(input).unwrap();
        assert_eq!(rows.len(), 2);
        assert_eq!(rows[1].name, "migrate");
        assert_eq!(rows[1].state, "exited");
    }

    #[test]
    fn rejects_unsafe_container_ids() {
        assert!(validate_container_id("abc123").is_ok());
        assert!(validate_container_id("abc;rm -rf /").is_err());
        assert!(validate_container_id("").is_err());
    }
}
