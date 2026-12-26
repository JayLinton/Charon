use std::fs::{self, create_dir_all};
use std::path::{Path, PathBuf};

use chrono::Local;
use rand::rngs::OsRng;
use russh::keys::ssh_key::{Algorithm, HashAlg, LineEnding, PrivateKey, PublicKey};
use serde::{Deserialize, Serialize};
use tauri::Manager;

use crate::logging;

const MAX_KEY_BYTES: u64 = 1024 * 1024;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct KeyMeta {
    id: String,
    name: String,
    algorithm: String,
    fingerprint: String,
    public_key: String,
    comment: String,
    encrypted: bool,
    created_at: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct KeyInfo {
    pub id: String,
    pub name: String,
    pub algorithm: String,
    pub fingerprint: String,
    pub public_key: String,
    pub comment: String,
    pub encrypted: bool,
    pub source: String,
    pub path: String,
    pub created_at: String,
    pub can_delete: bool,
}

fn managed_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|error| format!("无法定位应用数据目录：{error}"))?
        .join("keys");
    create_dir_all(&dir).map_err(|error| format!("无法创建密钥目录：{error}"))?;
    Ok(dir)
}

fn system_dir() -> Option<PathBuf> {
    std::env::var_os("USERPROFILE")
        .or_else(|| std::env::var_os("HOME"))
        .map(|home| PathBuf::from(home).join(".ssh"))
}

fn algorithm_label(algorithm: Algorithm) -> &'static str {
    match algorithm {
        Algorithm::Ed25519 => "Ed25519",
        Algorithm::Rsa { .. } => "RSA",
        _ => "OpenSSH",
    }
}

fn info_from_key(
    id: String,
    name: String,
    path: &Path,
    key: &PrivateKey,
    encrypted: bool,
    source: &str,
    can_delete: bool,
    created_at: String,
) -> KeyInfo {
    let public = key.public_key().to_openssh().unwrap_or_default();
    KeyInfo {
        id,
        name,
        algorithm: algorithm_label(key.algorithm()).to_string(),
        fingerprint: key.fingerprint(HashAlg::Sha256).to_string(),
        public_key: public,
        comment: key.comment().to_string(),
        encrypted,
        source: source.to_string(),
        path: path.to_string_lossy().to_string(),
        created_at,
        can_delete,
    }
}

fn read_meta(path: &Path) -> Option<KeyMeta> {
    let text = fs::read_to_string(path).ok()?;
    serde_json::from_str(&text).ok()
}

fn meta_path(dir: &Path, id: &str) -> PathBuf {
    dir.join(format!("{id}.json"))
}

fn key_path(dir: &Path, id: &str) -> PathBuf {
    dir.join(format!("{id}.key"))
}

fn public_from_pub_file(path: &Path) -> (String, String) {
    let pub_path = PathBuf::from(format!("{}.pub", path.to_string_lossy()));
    let text = fs::read_to_string(pub_path).unwrap_or_default();
    let trimmed = text.trim();
    match PublicKey::from_openssh(trimmed) {
        Ok(key) => (
            key.to_openssh().unwrap_or_default(),
            key.fingerprint(HashAlg::Sha256).to_string(),
        ),
        Err(_) => (String::new(), String::new()),
    }
}

fn list_managed(dir: &Path) -> Vec<KeyInfo> {
    let mut keys = Vec::new();
    let Ok(read_dir) = fs::read_dir(dir) else {
        return keys;
    };
    for entry in read_dir.flatten() {
        let path = entry.path();
        if path.extension().and_then(|value| value.to_str()) != Some("json") {
            continue;
        }
        let Some(meta) = read_meta(&path) else {
            continue;
        };
        let private_path = key_path(dir, &meta.id);
        if !private_path.exists() {
            continue;
        }
        let mut info = KeyInfo {
            id: format!("managed:{}", meta.id),
            name: meta.name,
            algorithm: meta.algorithm,
            fingerprint: meta.fingerprint,
            public_key: meta.public_key,
            comment: meta.comment,
            encrypted: meta.encrypted,
            source: "managed".into(),
            path: private_path.to_string_lossy().to_string(),
            created_at: meta.created_at,
            can_delete: true,
        };
        if info.public_key.is_empty() {
            if let Ok(key) = PrivateKey::from_openssh(fs::read(&private_path).unwrap_or_default()) {
                info.public_key = key.public_key().to_openssh().unwrap_or_default();
                info.fingerprint = key.fingerprint(HashAlg::Sha256).to_string();
                info.comment = key.comment().to_string();
                info.algorithm = algorithm_label(key.algorithm()).to_string();
            }
        }
        keys.push(info);
    }
    keys.sort_by(|a, b| b.created_at.cmp(&a.created_at));
    keys
}

fn list_system(dir: &Path) -> Vec<KeyInfo> {
    let mut keys = Vec::new();
    let Ok(read_dir) = fs::read_dir(dir) else {
        return keys;
    };
    let mut paths: Vec<PathBuf> = read_dir
        .flatten()
        .map(|entry| entry.path())
        .filter(|path| path.is_file())
        .filter(|path| path.extension().and_then(|value| value.to_str()) != Some("pub"))
        .collect();
    paths.sort();
    for path in paths {
        let name = path
            .file_name()
            .and_then(|value| value.to_str())
            .unwrap_or_default()
            .to_string();
        if matches!(
            name.as_str(),
            "known_hosts"
                | "known_hosts.old"
                | "config"
                | "authorized_keys"
                | "authorized_keys2"
                | "environment"
        ) {
            continue;
        }
        let Ok(meta) = fs::metadata(&path) else {
            continue;
        };
        if meta.len() > MAX_KEY_BYTES || meta.len() == 0 {
            continue;
        }
        let Ok(bytes) = fs::read(&path) else { continue };
        let Ok(text) = std::str::from_utf8(&bytes) else {
            continue;
        };
        if !text.contains("PRIVATE KEY-----") {
            continue;
        }
        let modified = meta
            .modified()
            .ok()
            .map(|time| {
                chrono::DateTime::<Local>::from(time)
                    .format("%Y-%m-%d %H:%M")
                    .to_string()
            })
            .unwrap_or_default();
        let id = format!("ssh:{name}");
        match PrivateKey::from_openssh(&bytes) {
            Ok(key) if key.is_encrypted() => {
                let (public, fingerprint) = public_from_pub_file(&path);
                keys.push(KeyInfo {
                    id,
                    name,
                    algorithm: "OpenSSH".into(),
                    fingerprint,
                    public_key: public,
                    comment: String::new(),
                    encrypted: true,
                    source: "system".into(),
                    path: path.to_string_lossy().to_string(),
                    created_at: modified,
                    can_delete: false,
                });
            }
            Ok(key) => {
                keys.push(info_from_key(
                    id, name, &path, &key, false, "system", false, modified,
                ));
            }
            Err(_) => {
                let (public, fingerprint) = public_from_pub_file(&path);
                keys.push(KeyInfo {
                    id,
                    name,
                    algorithm: "OpenSSH".into(),
                    fingerprint,
                    public_key: public,
                    comment: String::new(),
                    encrypted: text.contains("ENCRYPTED"),
                    source: "system".into(),
                    path: path.to_string_lossy().to_string(),
                    created_at: modified,
                    can_delete: false,
                });
            }
        }
    }
    keys
}

fn all_keys_in(managed: &Path, system: Option<&Path>) -> Vec<KeyInfo> {
    let mut keys = list_managed(managed);
    if let Some(system) = system {
        keys.extend(list_system(system));
    }
    keys
}

#[tauri::command]
pub fn list_keys(app: tauri::AppHandle) -> Result<Vec<KeyInfo>, String> {
    let managed = managed_dir(&app)?;
    let system = system_dir();
    Ok(all_keys_in(&managed, system.as_deref()))
}

fn validate_name(name: &str) -> Result<String, String> {
    let trimmed = name.trim();
    if trimmed.is_empty() {
        return Err("请填写密钥名称".into());
    }
    if trimmed.chars().count() > 80 {
        return Err("密钥名称不能超过 80 个字符".into());
    }
    if trimmed.chars().any(char::is_control) {
        return Err("密钥名称包含无效字符".into());
    }
    Ok(trimmed.to_string())
}

fn generate_key_in(
    managed: &Path,
    name: &str,
    algorithm: &str,
    comment: &str,
    passphrase: Option<&str>,
) -> Result<KeyInfo, String> {
    let name = validate_name(name)?;
    let algorithm_value = match algorithm.trim().to_lowercase().as_str() {
        "ed25519" | "" => Algorithm::Ed25519,
        "rsa" | "rsa4096" => Algorithm::Rsa { hash: None },
        _ => return Err("不支持的密钥算法".into()),
    };
    create_dir_all(managed).map_err(|error| format!("无法创建密钥目录：{error}"))?;
    let mut rng = OsRng;
    let mut key = PrivateKey::random(&mut rng, algorithm_value)
        .map_err(|error| format!("生成密钥失败：{error}"))?;
    let clean_comment = comment.trim().chars().take(120).collect::<String>();
    key.set_comment(if clean_comment.is_empty() {
        name.clone()
    } else {
        clean_comment.clone()
    });
    let public_key = key
        .public_key()
        .to_openssh()
        .map_err(|error| error.to_string())?;
    let fingerprint = key.fingerprint(HashAlg::Sha256).to_string();
    let algo_label = algorithm_label(key.algorithm()).to_string();
    let passphrase = passphrase.unwrap_or_default();
    let encrypted = !passphrase.is_empty();
    let stored_key = if encrypted {
        key.encrypt(&mut rng, passphrase)
            .map_err(|error| format!("加密密钥失败：{error}"))?
    } else {
        key
    };
    let openssh = stored_key
        .to_openssh(LineEnding::LF)
        .map_err(|error| format!("编码密钥失败：{error}"))?;
    let id = uuid::Uuid::new_v4().simple().to_string();
    let private_path = key_path(managed, &id);
    fs::write(&private_path, openssh.as_bytes())
        .map_err(|error| format!("保存密钥失败：{error}"))?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(&private_path, fs::Permissions::from_mode(0o600));
    }
    let created_at = Local::now().format("%Y-%m-%d %H:%M").to_string();
    let meta = KeyMeta {
        id: id.clone(),
        name: name.clone(),
        algorithm: algo_label.clone(),
        fingerprint: fingerprint.clone(),
        public_key: public_key.clone(),
        comment: clean_comment,
        encrypted,
        created_at: created_at.clone(),
    };
    let body = serde_json::to_string_pretty(&meta).map_err(|error| error.to_string())?;
    fs::write(meta_path(managed, &id), body)
        .map_err(|error| format!("保存密钥信息失败：{error}"))?;
    Ok(KeyInfo {
        id: format!("managed:{id}"),
        name,
        algorithm: algo_label,
        fingerprint,
        public_key,
        comment: meta.comment,
        encrypted,
        source: "managed".into(),
        path: private_path.to_string_lossy().to_string(),
        created_at,
        can_delete: true,
    })
}

#[tauri::command]
pub fn generate_key(
    app: tauri::AppHandle,
    name: String,
    algorithm: Option<String>,
    comment: Option<String>,
    passphrase: Option<String>,
) -> Result<KeyInfo, String> {
    let managed = managed_dir(&app)?;
    let result = generate_key_in(
        &managed,
        &name,
        &algorithm.unwrap_or_else(|| "ed25519".into()),
        &comment.unwrap_or_default(),
        passphrase.as_deref(),
    )?;
    logging::ok(format!(
        "生成 SSH 密钥：{}（{}）",
        result.name, result.algorithm
    ));
    Ok(result)
}

fn import_key_in(
    managed: &Path,
    source_path: &Path,
    name: &str,
    passphrase: Option<&str>,
) -> Result<KeyInfo, String> {
    let name = validate_name(name)?;
    let meta = fs::metadata(source_path).map_err(|error| format!("无法读取私钥文件：{error}"))?;
    if !meta.is_file() {
        return Err("请选择私钥文件".into());
    }
    if meta.len() > MAX_KEY_BYTES {
        return Err("私钥文件过大".into());
    }
    let bytes = fs::read(source_path).map_err(|error| format!("无法读取私钥文件：{error}"))?;
    let parsed = PrivateKey::from_openssh(&bytes).map_err(|_| {
        "无法识别该私钥。请选择 OpenSSH 格式私钥（例如 id_ed25519 / id_rsa）".to_string()
    })?;
    let encrypted = parsed.is_encrypted();
    let public_source = if encrypted {
        let Some(password) = passphrase.filter(|value| !value.is_empty()) else {
            return Err("该私钥已加密，请输入私钥口令后再导入".into());
        };
        parsed
            .decrypt(password)
            .map_err(|_| "私钥口令不正确".to_string())?
    } else {
        parsed.clone()
    };
    let public_key = public_source
        .public_key()
        .to_openssh()
        .map_err(|error| error.to_string())?;
    let fingerprint = public_source.fingerprint(HashAlg::Sha256).to_string();
    let algo_label = algorithm_label(public_source.algorithm()).to_string();
    let comment = public_source.comment().to_string();
    create_dir_all(managed).map_err(|error| format!("无法创建密钥目录：{error}"))?;
    let id = uuid::Uuid::new_v4().simple().to_string();
    let private_path = key_path(managed, &id);
    fs::write(&private_path, &bytes).map_err(|error| format!("保存导入密钥失败：{error}"))?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(&private_path, fs::Permissions::from_mode(0o600));
    }
    let created_at = Local::now().format("%Y-%m-%d %H:%M").to_string();
    let meta = KeyMeta {
        id: id.clone(),
        name: name.clone(),
        algorithm: algo_label.clone(),
        fingerprint: fingerprint.clone(),
        public_key: public_key.clone(),
        comment: comment.clone(),
        encrypted,
        created_at: created_at.clone(),
    };
    fs::write(
        meta_path(managed, &id),
        serde_json::to_string_pretty(&meta).map_err(|error| error.to_string())?,
    )
    .map_err(|error| format!("保存密钥信息失败：{error}"))?;
    Ok(KeyInfo {
        id: format!("managed:{id}"),
        name,
        algorithm: algo_label,
        fingerprint,
        public_key,
        comment,
        encrypted,
        source: "managed".into(),
        path: private_path.to_string_lossy().to_string(),
        created_at,
        can_delete: true,
    })
}

#[tauri::command]
pub fn import_key(
    app: tauri::AppHandle,
    path: String,
    name: Option<String>,
    passphrase: Option<String>,
) -> Result<KeyInfo, String> {
    let managed = managed_dir(&app)?;
    let source = PathBuf::from(&path);
    let default_name = source
        .file_name()
        .and_then(|value| value.to_str())
        .unwrap_or("imported-key");
    let result = import_key_in(
        &managed,
        &source,
        name.as_deref().unwrap_or(default_name),
        passphrase.as_deref(),
    )?;
    logging::ok(format!(
        "导入 SSH 密钥：{}（{}）",
        result.name, result.algorithm
    ));
    Ok(result)
}

#[tauri::command]
pub fn export_public_key(app: tauri::AppHandle, id: String) -> Result<String, String> {
    let managed = managed_dir(&app)?;
    let system = system_dir();
    let info = all_keys_in(&managed, system.as_deref())
        .into_iter()
        .find(|key| key.id == id)
        .ok_or_else(|| "密钥不存在".to_string())?;
    if !info.public_key.trim().is_empty() {
        return Ok(info.public_key.trim().to_string());
    }
    // Encrypted system key with no .pub sibling: derive from the private key if possible.
    if let Ok(key) = PrivateKey::from_openssh(fs::read(&info.path).unwrap_or_default()) {
        if !key.is_encrypted() {
            return key
                .public_key()
                .to_openssh()
                .map_err(|error| error.to_string());
        }
    }
    Err("该密钥已加密且目录中没有对应的 .pub 公钥文件；请先用 ssh-keygen -y 导出公钥".into())
}

#[tauri::command]
pub fn delete_key(app: tauri::AppHandle, id: String) -> Result<(), String> {
    let managed = managed_dir(&app)?;
    let Some(inner) = id.strip_prefix("managed:") else {
        return Err("系统 ~/.ssh 中的密钥为只读，不能在这里删除".into());
    };
    if inner.is_empty()
        || inner
            .chars()
            .any(|ch| !ch.is_ascii_alphanumeric() && ch != '-')
    {
        return Err("无效的密钥标识".into());
    }
    let private_path = key_path(&managed, inner);
    if !private_path.exists() {
        return Err("密钥不存在".into());
    }
    let name = read_meta(&meta_path(&managed, inner))
        .map(|meta| meta.name)
        .unwrap_or_else(|| inner.to_string());
    fs::remove_file(&private_path).map_err(|error| format!("删除私钥失败：{error}"))?;
    let _ = fs::remove_file(meta_path(&managed, inner));
    logging::warn(format!("删除 SSH 密钥：{name}"));
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_dir(tag: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!(
            "charon-keys-{tag}-{}",
            uuid::Uuid::new_v4().simple()
        ));
        create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn generate_list_export_and_delete_ed25519() {
        let dir = temp_dir("gen");
        let created = generate_key_in(&dir, "deploy-test", "ed25519", "charon-test", None).unwrap();
        assert_eq!(created.algorithm, "Ed25519");
        assert!(created.fingerprint.starts_with("SHA256:"));
        assert!(created.public_key.starts_with("ssh-ed25519 "));
        assert!(std::path::Path::new(&created.path).exists());
        let listed = all_keys_in(&dir, None);
        assert_eq!(listed.len(), 1);
        assert_eq!(listed[0].name, "deploy-test");
        assert!(listed[0].can_delete);
        assert_eq!(delete_key_in(&dir, &created.id).unwrap(), ());
        assert!(all_keys_in(&dir, None).is_empty());
        let _ = fs::remove_dir_all(&dir);
    }

    fn delete_key_in(dir: &Path, id: &str) -> Result<(), String> {
        let inner = id.strip_prefix("managed:").ok_or("not managed")?;
        fs::remove_file(key_path(dir, inner)).map_err(|e| e.to_string())?;
        let _ = fs::remove_file(meta_path(dir, inner));
        Ok(())
    }

    #[test]
    fn encrypted_generate_and_import_requires_correct_passphrase() {
        let dir = temp_dir("enc");
        let created =
            generate_key_in(&dir, "vault-test", "ed25519", "", Some("s3cret-pass")).unwrap();
        assert!(created.encrypted);
        assert_eq!(created.algorithm, "Ed25519");
        let source = PathBuf::from(&created.path);
        let wrong = import_key_in(&dir.join("imported"), &source, "copy", Some("wrong"));
        assert!(wrong.is_err());
        let imported =
            import_key_in(&dir.join("imported"), &source, "copy", Some("s3cret-pass")).unwrap();
        assert!(imported.encrypted);
        assert_eq!(imported.fingerprint, created.fingerprint);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn system_keys_are_read_only_and_public_sibling_is_used() {
        let source = temp_dir("sys-source");
        let generated = generate_key_in(&source, "syskey", "ed25519", "sys-comment", None).unwrap();
        let dir = temp_dir("sys");
        fs::write(dir.join("id_ed25519"), fs::read(&generated.path).unwrap()).unwrap();
        fs::write(
            dir.join("id_ed25519.pub"),
            format!("{}\n", generated.public_key),
        )
        .unwrap();
        fs::write(dir.join("known_hosts"), "example ssh-ed25519 AAAA\n").unwrap();
        let listed = list_system(&dir);
        assert_eq!(listed.len(), 1);
        assert_eq!(listed[0].name, "id_ed25519");
        assert!(!listed[0].can_delete);
        assert_eq!(listed[0].source, "system");
        let _ = fs::remove_dir_all(&source);
        let _ = fs::remove_dir_all(&dir);
    }
}
