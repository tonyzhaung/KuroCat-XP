use serde::{Deserialize, Serialize};
use std::{fs, io::ErrorKind, path::PathBuf};
use tauri::WebviewWindow;

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ExperienceTotals {
    active_ms: u64,
    key_presses: u64,
    mouse_awards: u64,
}

fn experience_path() -> PathBuf {
    crate::config::app_data_dir().join("experience.json")
}

#[tauri::command]
pub(crate) fn load_experience() -> Result<Option<ExperienceTotals>, String> {
    match fs::read(experience_path()) {
        Ok(bytes) => serde_json::from_slice(&bytes).map(Some).map_err(|error| error.to_string()),
        Err(error) if error.kind() == ErrorKind::NotFound => Ok(None),
        Err(error) => Err(error.to_string()),
    }
}

#[tauri::command]
pub(crate) fn save_experience(window: WebviewWindow, totals: ExperienceTotals) -> Result<(), String> {
    if window.label() != "main" {
        return Err("Experience progress belongs to the desktop pet window.".to_string());
    }
    crate::config::save_local_json(&experience_path(), &totals).map_err(|error| error.to_string())
}
