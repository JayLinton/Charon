const SERVICE: &str = "dev.charon.desktop";

fn entry(host_id: &str) -> Result<keyring::Entry, String> {
    keyring::Entry::new(SERVICE, &format!("host:{host_id}")).map_err(|e| e.to_string())
}

pub fn set(host_id: &str, secret: &str) -> Result<(), String> {
    entry(host_id)?
        .set_password(secret)
        .map_err(|e| e.to_string())
}

pub fn get(host_id: &str) -> Result<Option<String>, String> {
    match entry(host_id)?.get_password() {
        Ok(secret) => Ok(Some(secret)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

pub fn has(host_id: &str) -> bool {
    matches!(get(host_id), Ok(Some(secret)) if !secret.is_empty())
}

pub fn delete(host_id: &str) -> Result<(), String> {
    match entry(host_id)?.delete_credential() {
        Ok(()) => Ok(()),
        Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(e.to_string()),
    }
}
