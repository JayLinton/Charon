use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};

use futures_util::StreamExt;
use serde::{Deserialize, Serialize};
use tauri::Emitter;

use crate::{db, host_commands::DbState, secrets};

const AI_SETTING: &str = "ai_provider";
const AI_PROVIDERS: &str = "ai_providers";
const AI_SECRET: &str = "ai:api_key";
const AI_KEY_PREFIX: &str = "ai:key:";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct AiConfig {
    base_url: String,
    model: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AiProvider {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub vendor: String,
    pub base_url: String,
    pub model: String,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct AiStore {
    #[serde(default)]
    active: String,
    #[serde(default)]
    providers: Vec<AiProvider>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AiProviderStatus {
    pub id: String,
    pub name: String,
    pub vendor: String,
    pub base_url: String,
    pub model: String,
    pub has_key: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AiStatus {
    pub configured: bool,
    pub base_url: String,
    pub model: String,
    pub has_key: bool,
    pub active_id: String,
    pub providers: Vec<AiProviderStatus>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AiMessage {
    pub role: String,
    pub content: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct AiChunk {
    request_id: String,
    text: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct AiError {
    request_id: String,
    message: String,
}

#[derive(Default)]
pub struct AiManager {
    cancels: Arc<Mutex<HashMap<String, Arc<AtomicBool>>>>,
}

fn load_store(conn: &rusqlite::Connection) -> Result<AiStore, String> {
    if let Some(raw) = db::get_setting(conn, AI_PROVIDERS)? {
        if let Ok(mut store) = serde_json::from_str::<AiStore>(&raw) {
            store.providers.retain(|p| !p.id.is_empty());
            if store.active.is_empty() {
                store.active = store
                    .providers
                    .first()
                    .map(|p| p.id.clone())
                    .unwrap_or_default();
            }
            return Ok(store);
        }
    }
    if let Some(raw) = db::get_setting(conn, AI_SETTING)? {
        if let Ok(config) = serde_json::from_str::<AiConfig>(&raw) {
            return Ok(AiStore {
                active: "default".into(),
                providers: vec![AiProvider {
                    id: "default".into(),
                    name: "默认配置".into(),
                    vendor: "custom".into(),
                    base_url: config.base_url,
                    model: config.model,
                }],
            });
        }
    }
    Ok(AiStore::default())
}

fn save_store(conn: &rusqlite::Connection, store: &AiStore) -> Result<(), String> {
    db::set_setting(
        conn,
        AI_PROVIDERS,
        &serde_json::to_string(store).map_err(|e| e.to_string())?,
    )
}

fn provider_secret(id: &str) -> Result<Option<String>, String> {
    if let Some(key) = secrets::get(&format!("{AI_KEY_PREFIX}{id}"))? {
        return Ok(Some(key));
    }
    if id == "default" {
        return secrets::get(AI_SECRET);
    }
    Ok(None)
}

fn status(store: AiStore) -> Result<AiStatus, String> {
    let active = store
        .providers
        .iter()
        .find(|p| p.id == store.active)
        .or_else(|| store.providers.first());
    let mut providers = Vec::new();
    for provider in &store.providers {
        providers.push(AiProviderStatus {
            id: provider.id.clone(),
            name: provider.name.clone(),
            vendor: if provider.vendor.is_empty() {
                "custom".into()
            } else {
                provider.vendor.clone()
            },
            base_url: provider.base_url.clone(),
            model: provider.model.clone(),
            has_key: provider_secret(&provider.id)?.is_some(),
        });
    }
    let has_key = active
        .map(|p| provider_secret(&p.id).map(|k| k.is_some()))
        .transpose()?
        .unwrap_or(false);
    let (base_url, model) = active
        .map(|p| (p.base_url.clone(), p.model.clone()))
        .unwrap_or_else(|| ("https://api.openai.com/v1".into(), "gpt-4o-mini".into()));
    Ok(AiStatus {
        configured: has_key,
        base_url,
        model,
        has_key,
        active_id: active.map(|p| p.id.clone()).unwrap_or_default(),
        providers,
    })
}

#[tauri::command]
pub async fn ai_status(state: tauri::State<'_, DbState>) -> Result<AiStatus, String> {
    let store = {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        load_store(&conn)?
    };
    tauri::async_runtime::spawn_blocking(move || status(store))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn ai_save_config(
    state: tauri::State<'_, DbState>,
    id: Option<String>,
    name: String,
    vendor: String,
    base_url: String,
    model: String,
    api_key: Option<String>,
) -> Result<AiStatus, String> {
    let is_new = id.as_deref().unwrap_or("").trim().is_empty();
    let name = name.trim().to_string();
    if name.is_empty() {
        return Err("请填写供应商名称".into());
    }
    let vendor = if vendor.trim().is_empty() {
        "custom".to_string()
    } else {
        vendor.trim().to_string()
    };
    let base = base_url.trim().trim_end_matches('/').to_string();
    if base.is_empty() {
        return Err("请填写服务地址".into());
    }
    let parsed = reqwest::Url::parse(&base).map_err(|_| "服务地址无效".to_string())?;
    if parsed.scheme() != "http" && parsed.scheme() != "https" {
        return Err("服务地址必须以 http:// 或 https:// 开头".into());
    }
    let model = model.trim().to_string();
    if model.is_empty() {
        return Err("请填写模型名称".into());
    }
    let set_key = api_key
        .map(|k| k.trim().to_string())
        .filter(|k| !k.is_empty());
    if is_new && set_key.is_none() {
        return Err("新供应商必须填写 API Key".into());
    }

    let (provider_id, store) = {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        let mut store = load_store(&conn)?;
        let provider_id = id
            .filter(|id| !id.trim().is_empty())
            .unwrap_or_else(|| uuid::Uuid::new_v4().simple().to_string());
        if let Some(existing) = store.providers.iter_mut().find(|p| p.id == provider_id) {
            existing.name = name;
            existing.vendor = vendor;
            existing.base_url = base;
            existing.model = model;
        } else {
            store.providers.push(AiProvider {
                id: provider_id.clone(),
                name,
                vendor,
                base_url: base,
                model,
            });
        }
        store.active = provider_id.clone();
        save_store(&conn, &store)?;
        (provider_id, store)
    };

    if let Some(key) = set_key {
        let secret_name = format!("{AI_KEY_PREFIX}{provider_id}");
        tauri::async_runtime::spawn_blocking(move || secrets::set(&secret_name, &key))
            .await
            .map_err(|e| e.to_string())??;
    }

    tauri::async_runtime::spawn_blocking(move || status(store))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn ai_delete_provider(
    state: tauri::State<'_, DbState>,
    id: String,
) -> Result<AiStatus, String> {
    let store = {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        let mut store = load_store(&conn)?;
        store.providers.retain(|p| p.id != id);
        if store.active == id {
            store.active = store
                .providers
                .first()
                .map(|p| p.id.clone())
                .unwrap_or_default();
        }
        save_store(&conn, &store)?;
        store
    };
    let secret_name = format!("{AI_KEY_PREFIX}{id}");
    let _ = tauri::async_runtime::spawn_blocking(move || secrets::delete(&secret_name)).await;
    tauri::async_runtime::spawn_blocking(move || status(store))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn ai_set_active(
    state: tauri::State<'_, DbState>,
    id: String,
) -> Result<AiStatus, String> {
    let store = {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        let mut store = load_store(&conn)?;
        if !store.providers.iter().any(|p| p.id == id) {
            return Err("供应商不存在".into());
        }
        store.active = id;
        save_store(&conn, &store)?;
        store
    };
    tauri::async_runtime::spawn_blocking(move || status(store))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn ai_test_provider(
    state: tauri::State<'_, DbState>,
    id: String,
) -> Result<String, String> {
    let provider = {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        let store = load_store(&conn)?;
        store.providers.into_iter().find(|p| p.id == id)
    }
    .ok_or_else(|| "供应商不存在".to_string())?;
    let key = tauri::async_runtime::spawn_blocking(move || provider_secret(&id))
        .await
        .map_err(|e| e.to_string())??
        .ok_or_else(|| "尚未保存 API Key".to_string())?;
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(10))
        .build()
        .map_err(|e| e.to_string())?;
    let response = client
        .get(format!(
            "{}/models",
            provider.base_url.trim_end_matches('/')
        ))
        .bearer_auth(key)
        .send()
        .await
        .map_err(|e| format!("连接失败：{e}"))?;
    if response.status().is_success() {
        Ok(format!("连接正常 · {}", provider.name))
    } else {
        let status = response.status();
        let body = response.text().await.unwrap_or_default();
        Err(format!(
            "HTTP {status}：{}",
            body.trim().chars().take(180).collect::<String>()
        ))
    }
}

#[tauri::command]
pub async fn ai_chat(
    app: tauri::AppHandle,
    state: tauri::State<'_, DbState>,
    manager: tauri::State<'_, AiManager>,
    messages: Vec<AiMessage>,
) -> Result<String, String> {
    if messages.is_empty() {
        return Err("消息不能为空".into());
    }
    let provider = {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        let store = load_store(&conn)?;
        store
            .providers
            .iter()
            .find(|p| p.id == store.active)
            .or_else(|| store.providers.first())
            .cloned()
            .ok_or_else(|| "尚未配置 AI 服务".to_string())?
    };
    let provider_id = provider.id.clone();
    let key = tauri::async_runtime::spawn_blocking(move || provider_secret(&provider_id))
        .await
        .map_err(|e| e.to_string())??
        .ok_or_else(|| "尚未保存 API Key".to_string())?;
    let request_id = uuid::Uuid::new_v4().simple().to_string();
    let cancel = Arc::new(AtomicBool::new(false));
    {
        let mut cancels = manager.cancels.lock().map_err(|e| e.to_string())?;
        cancels.insert(request_id.clone(), cancel.clone());
    }
    let url = format!(
        "{}/chat/completions",
        provider.base_url.trim_end_matches('/')
    );
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(120))
        .build()
        .map_err(|e| e.to_string())?;
    let response = client
        .post(&url)
        .bearer_auth(key)
        .json(&serde_json::json!({
            "model": provider.model,
            "stream": true,
            "messages": messages
        }))
        .send()
        .await
        .map_err(|e| format!("AI 请求失败：{e}"))?;
    if !response.status().is_success() {
        let status = response.status();
        let text = response.text().await.unwrap_or_default();
        let message = serde_json::from_str::<serde_json::Value>(&text)
            .ok()
            .and_then(|v| {
                v.get("error")
                    .and_then(|e| e.get("message"))
                    .and_then(|m| m.as_str())
                    .map(str::to_string)
            })
            .unwrap_or_else(|| text.chars().take(200).collect());
        let mut cancels = manager.cancels.lock().map_err(|e| e.to_string())?;
        cancels.remove(&request_id);
        return Err(format!("AI 服务返回 HTTP {status}：{message}"));
    }

    let app_handle = app.clone();
    let state_handle = manager.cancels.clone();
    let rid = request_id.clone();
    tauri::async_runtime::spawn(async move {
        let mut stream = response.bytes_stream();
        let mut buffer = String::new();
        while let Some(item) = stream.next().await {
            if cancel.load(Ordering::Relaxed) {
                break;
            }
            let bytes = match item {
                Ok(b) => b,
                Err(e) => {
                    let _ = app_handle.emit(
                        "ai://error",
                        AiError {
                            request_id: rid.clone(),
                            message: format!("AI 流中断：{e}"),
                        },
                    );
                    break;
                }
            };
            buffer.push_str(&String::from_utf8_lossy(&bytes));
            while let Some(pos) = buffer.find('\n') {
                let line = buffer[..pos].trim_end_matches('\r').to_string();
                buffer.drain(..=pos);
                if let Some(data) = line.strip_prefix("data:") {
                    let data = data.trim();
                    if data.is_empty() {
                        continue;
                    }
                    if data == "[DONE]" {
                        break;
                    }
                    if let Ok(value) = serde_json::from_str::<serde_json::Value>(data) {
                        let text = value
                            .get("choices")
                            .and_then(|c| c.get(0))
                            .and_then(|c| c.get("delta"))
                            .and_then(|d| d.get("content"))
                            .and_then(|c| c.as_str())
                            .unwrap_or("");
                        if !text.is_empty() {
                            let _ = app_handle.emit(
                                "ai://chunk",
                                AiChunk {
                                    request_id: rid.clone(),
                                    text: text.to_string(),
                                },
                            );
                        }
                    }
                }
            }
        }
        if let Ok(mut cancels) = state_handle.lock() {
            cancels.remove(&rid);
        }
        let _ = app_handle.emit("ai://done", serde_json::json!({ "requestId": rid }));
    });

    Ok(request_id)
}

#[tauri::command]
pub async fn ai_cancel(
    manager: tauri::State<'_, AiManager>,
    request_id: String,
) -> Result<(), String> {
    let cancels = manager.cancels.lock().map_err(|e| e.to_string())?;
    if let Some(flag) = cancels.get(&request_id) {
        flag.store(true, Ordering::Relaxed);
    }
    Ok(())
}
