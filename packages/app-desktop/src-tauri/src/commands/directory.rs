use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct FileEntry {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
    pub size: u64,
    pub modified: u64,
    pub extension: Option<String>,
    pub is_hidden: bool,
    pub is_symlink: bool,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Volume {
    pub name: String,
    pub path: String,
    pub total_space: u64,
    pub available_space: u64,
    pub is_removable: bool,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct SubdirEntry {
    pub name: String,
    pub path: String,
    pub is_hidden: bool,
    pub is_symlink: bool,
}

#[tauri::command]
pub async fn read_directory(path: String) -> Result<Vec<FileEntry>, String> {
    let canonical = fs::canonicalize(&path).map_err(|e| format!("Invalid path: {}", e))?;

    tauri::async_runtime::spawn_blocking(move || {
        let entries =
            fs::read_dir(&canonical).map_err(|e| format!("Cannot read directory: {}", e))?;

        let mut result = Vec::new();

        for entry in entries {
            let entry = match entry {
                Ok(e) => e,
                Err(_) => continue,
            };

            let metadata = match entry.metadata() {
                Ok(m) => m,
                Err(_) => continue,
            };

            let name = entry.file_name().to_string_lossy().to_string();
            let file_path = entry.path();
            let is_hidden = name.starts_with('.');

            result.push(FileEntry {
                name,
                path: file_path.to_string_lossy().to_string(),
                is_dir: metadata.is_dir(),
                size: metadata.len(),
                modified: metadata
                    .modified()
                    .ok()
                    .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                    .map(|d| d.as_secs())
                    .unwrap_or(0),
                extension: file_path
                    .extension()
                    .map(|e| e.to_string_lossy().to_string()),
                is_hidden,
                is_symlink: fs::symlink_metadata(entry.path())
                    .map(|sm| sm.file_type().is_symlink())
                    .unwrap_or(false),
            });
        }

        Ok(result)
    })
    .await
    .map_err(|e| format!("Task failed: {}", e))?
}

#[tauri::command]
pub async fn get_home_dir() -> Result<String, String> {
    dirs::home_dir()
        .map(|p| p.to_string_lossy().to_string())
        .ok_or_else(|| "Could not determine home directory".to_string())
}

#[tauri::command]
pub async fn get_volumes() -> Result<Vec<Volume>, String> {
    let mut volumes = Vec::new();

    #[cfg(target_os = "macos")]
    {
        // List /Volumes
        if let Ok(entries) = fs::read_dir("/Volumes") {
            for entry in entries.flatten() {
                let path = entry.path();
                let name = entry.file_name().to_string_lossy().to_string();
                volumes.push(Volume {
                    name,
                    path: path.to_string_lossy().to_string(),
                    total_space: 0,
                    available_space: 0,
                    is_removable: path != PathBuf::from("/Volumes/Macintosh HD"),
                });
            }
        }
        // Always include root
        if volumes.is_empty() {
            volumes.push(Volume {
                name: "Macintosh HD".to_string(),
                path: "/".to_string(),
                total_space: 0,
                available_space: 0,
                is_removable: false,
            });
        }
    }

    #[cfg(target_os = "windows")]
    {
        // List drive letters A-Z
        for letter in b'A'..=b'Z' {
            let drive = format!("{}:\\", letter as char);
            if PathBuf::from(&drive).exists() {
                volumes.push(Volume {
                    name: format!("{}: Drive", letter as char),
                    path: drive,
                    total_space: 0,
                    available_space: 0,
                    is_removable: false,
                });
            }
        }
    }

    #[cfg(target_os = "linux")]
    {
        // Root filesystem
        volumes.push(Volume {
            name: "Root".to_string(),
            path: "/".to_string(),
            total_space: 0,
            available_space: 0,
            is_removable: false,
        });
        // Check /media and /mnt for mounted volumes
        for mount_dir in &["/media", "/mnt"] {
            if let Ok(entries) = fs::read_dir(mount_dir) {
                for entry in entries.flatten() {
                    let path = entry.path();
                    if path.is_dir() {
                        volumes.push(Volume {
                            name: entry.file_name().to_string_lossy().to_string(),
                            path: path.to_string_lossy().to_string(),
                            total_space: 0,
                            available_space: 0,
                            is_removable: true,
                        });
                    }
                }
            }
        }
    }

    Ok(volumes)
}

#[tauri::command]
pub async fn validate_path(path: String) -> Result<bool, String> {
    // Canonicalize to prevent path traversal probing
    match fs::canonicalize(&path) {
        Ok(_) => Ok(true),
        Err(_) => Ok(false),
    }
}

#[tauri::command]
pub async fn read_subdirectories(path: String) -> Result<Vec<SubdirEntry>, String> {
    let canonical = fs::canonicalize(&path).map_err(|e| format!("Invalid path: {}", e))?;

    tauri::async_runtime::spawn_blocking(move || {
        let entries =
            fs::read_dir(&canonical).map_err(|e| format!("Cannot read directory: {}", e))?;

        let mut result = Vec::new();

        for entry in entries {
            let entry = match entry {
                Ok(e) => e,
                Err(_) => continue,
            };

            let metadata = match entry.metadata() {
                Ok(m) => m,
                Err(_) => continue,
            };

            if !metadata.is_dir() {
                continue;
            }

            let name = entry.file_name().to_string_lossy().to_string();
            let file_path = entry.path();
            let is_hidden = name.starts_with('.');

            // Use symlink_metadata to detect symlinks pointing to directories
            let is_symlink = match fs::symlink_metadata(entry.path()) {
                Ok(sm) => sm.file_type().is_symlink(),
                Err(_) => false,
            };

            result.push(SubdirEntry {
                name,
                path: file_path.to_string_lossy().to_string(),
                is_hidden,
                is_symlink,
            });
        }

        result.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));

        Ok(result)
    })
    .await
    .map_err(|e| format!("Task failed: {}", e))?
}

const MAX_DIR_DEPTH: u32 = 128;

fn calc_dir_size(path: &Path, depth: u32) -> u64 {
    if depth >= MAX_DIR_DEPTH {
        return 0;
    }

    let entries = match fs::read_dir(path) {
        Ok(e) => e,
        Err(_) => return 0,
    };

    let mut total: u64 = 0;
    for entry in entries.flatten() {
        let metadata = match fs::symlink_metadata(entry.path()) {
            Ok(m) => m,
            Err(_) => continue,
        };
        // Skip symlinks to prevent infinite loops
        if metadata.file_type().is_symlink() {
            total += metadata.len();
        } else if metadata.is_dir() {
            total += calc_dir_size(&entry.path(), depth + 1);
        } else {
            total += metadata.len();
        }
    }
    total
}

#[tauri::command]
pub async fn get_directory_size(path: String) -> Result<u64, String> {
    let canonical = fs::canonicalize(&path).map_err(|e| format!("Invalid path: {}", e))?;

    let size = tauri::async_runtime::spawn_blocking(move || calc_dir_size(&canonical, 0))
        .await
        .map_err(|e| format!("Task failed: {}", e))?;

    Ok(size)
}
