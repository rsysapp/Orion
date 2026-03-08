use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Emitter};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CopyProgress {
    pub current_file: String,
    pub files_done: usize,
    pub files_total: usize,
    pub bytes_done: u64,
    pub bytes_total: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ConflictInfo {
    pub source_path: String,
    pub source_name: String,
    pub source_size: u64,
    pub source_is_dir: bool,
    pub dest_path: String,
    pub dest_size: u64,
}

/// Check which source files conflict with existing files in destination.
#[tauri::command]
pub async fn check_conflicts(sources: Vec<String>, destination: String) -> Result<Vec<ConflictInfo>, String> {
    let dest_path = fs::canonicalize(&destination)
        .map_err(|e| format!("Invalid destination: {}", e))?;

    let mut conflicts = Vec::new();

    for source in &sources {
        let src_path = fs::canonicalize(source)
            .map_err(|e| format!("Invalid source: {}", e))?;

        let file_name = src_path
            .file_name()
            .ok_or_else(|| format!("Cannot determine file name for '{}'", source))?;

        let target = dest_path.join(file_name);

        if target.exists() {
            let src_meta = fs::metadata(&src_path).ok();
            let dst_meta = fs::metadata(&target).ok();

            conflicts.push(ConflictInfo {
                source_path: src_path.to_string_lossy().to_string(),
                source_name: file_name.to_string_lossy().to_string(),
                source_size: src_meta.as_ref().map(|m| m.len()).unwrap_or(0),
                source_is_dir: src_meta.as_ref().map(|m| m.is_dir()).unwrap_or(false),
                dest_path: target.to_string_lossy().to_string(),
                dest_size: dst_meta.as_ref().map(|m| m.len()).unwrap_or(0),
            });
        }
    }

    Ok(conflicts)
}

/// Copy files with progress events and conflict resolution.
/// `skip_paths` contains paths that should be skipped (user chose Skip).
/// `rename_paths` contains paths that should be auto-renamed.
#[tauri::command]
pub async fn copy_files(
    app: AppHandle,
    sources: Vec<String>,
    destination: String,
    skip_paths: Option<Vec<String>>,
    rename_paths: Option<Vec<String>>,
) -> Result<(), String> {
    let dest_path = fs::canonicalize(&destination)
        .map_err(|e| format!("Invalid destination: {}", e))?;

    if !dest_path.is_dir() {
        return Err("Destination is not a directory".to_string());
    }

    let skip_set: std::collections::HashSet<String> = skip_paths.unwrap_or_default().into_iter().collect();
    let rename_set: std::collections::HashSet<String> = rename_paths.unwrap_or_default().into_iter().collect();

    // Calculate total bytes for progress
    let total_files = sources.len();
    let total_bytes: u64 = sources.iter()
        .filter_map(|s| fs::canonicalize(s).ok())
        .map(|p| calculate_size(&p))
        .sum();

    let mut bytes_done: u64 = 0;

    for (i, source) in sources.iter().enumerate() {
        let src_path = fs::canonicalize(source)
            .map_err(|e| format!("Invalid source path '{}': {}", source, e))?;

        if skip_set.contains(&src_path.to_string_lossy().to_string()) {
            continue;
        }

        let file_name = src_path
            .file_name()
            .ok_or_else(|| format!("Cannot determine file name for '{}'", source))?;

        let mut target = dest_path.join(file_name);

        // Auto-rename if requested
        if rename_set.contains(&src_path.to_string_lossy().to_string()) || target.exists() && rename_set.contains(&src_path.to_string_lossy().to_string()) {
            target = find_unique_name(&target);
        }

        // Emit progress
        let _ = app.emit("copy-progress", CopyProgress {
            current_file: file_name.to_string_lossy().to_string(),
            files_done: i,
            files_total: total_files,
            bytes_done,
            bytes_total: total_bytes,
        });

        if src_path.is_dir() {
            copy_dir_recursive(&src_path, &target)?;
        } else {
            fs::copy(&src_path, &target)
                .map_err(|e| format!("Failed to copy '{}': {}", source, e))?;
        }

        bytes_done += calculate_size(&src_path);
    }

    // Final progress event
    let _ = app.emit("copy-progress", CopyProgress {
        current_file: String::new(),
        files_done: total_files,
        files_total: total_files,
        bytes_done: total_bytes,
        bytes_total: total_bytes,
    });

    Ok(())
}

fn calculate_size(path: &Path) -> u64 {
    if path.is_dir() {
        fs::read_dir(path)
            .ok()
            .map(|entries| {
                entries
                    .filter_map(|e| e.ok())
                    .map(|e| calculate_size(&e.path()))
                    .sum()
            })
            .unwrap_or(0)
    } else {
        fs::metadata(path).map(|m| m.len()).unwrap_or(0)
    }
}

fn find_unique_name(path: &Path) -> PathBuf {
    if !path.exists() {
        return path.to_path_buf();
    }

    let parent = path.parent().unwrap_or(Path::new("/"));
    let stem = path.file_stem().unwrap_or_default().to_string_lossy().to_string();
    let ext = path.extension().map(|e| format!(".{}", e.to_string_lossy())).unwrap_or_default();

    let mut counter = 1;
    loop {
        let new_name = format!("{} ({}){}", stem, counter, ext);
        let new_path = parent.join(&new_name);
        if !new_path.exists() {
            return new_path;
        }
        counter += 1;
    }
}

fn copy_dir_recursive(src: &Path, dst: &Path) -> Result<(), String> {
    fs::create_dir_all(dst).map_err(|e| format!("Failed to create directory: {}", e))?;

    let entries = fs::read_dir(src).map_err(|e| format!("Failed to read directory: {}", e))?;

    for entry in entries {
        let entry = entry.map_err(|e| e.to_string())?;
        let src_path = entry.path();
        let dst_path = dst.join(entry.file_name());

        if src_path.is_dir() {
            copy_dir_recursive(&src_path, &dst_path)?;
        } else {
            fs::copy(&src_path, &dst_path).map_err(|e| format!("Failed to copy file: {}", e))?;
        }
    }

    Ok(())
}

#[tauri::command]
pub async fn move_files(
    app: AppHandle,
    sources: Vec<String>,
    destination: String,
    skip_paths: Option<Vec<String>>,
    rename_paths: Option<Vec<String>>,
) -> Result<(), String> {
    let dest_path = fs::canonicalize(&destination)
        .map_err(|e| format!("Invalid destination: {}", e))?;

    if !dest_path.is_dir() {
        return Err("Destination is not a directory".to_string());
    }

    let skip_set: std::collections::HashSet<String> = skip_paths.unwrap_or_default().into_iter().collect();
    let rename_set: std::collections::HashSet<String> = rename_paths.unwrap_or_default().into_iter().collect();
    let total_files = sources.len();

    for (i, source) in sources.iter().enumerate() {
        let src_path = fs::canonicalize(source)
            .map_err(|e| format!("Invalid source path '{}': {}", source, e))?;

        if skip_set.contains(&src_path.to_string_lossy().to_string()) {
            continue;
        }

        let file_name = src_path
            .file_name()
            .ok_or_else(|| format!("Cannot determine file name for '{}'", source))?;

        let mut target = dest_path.join(file_name);

        if rename_set.contains(&src_path.to_string_lossy().to_string()) {
            target = find_unique_name(&target);
        }

        let _ = app.emit("copy-progress", CopyProgress {
            current_file: file_name.to_string_lossy().to_string(),
            files_done: i,
            files_total: total_files,
            bytes_done: 0,
            bytes_total: 0,
        });

        fs::rename(&src_path, &target)
            .map_err(|e| format!("Failed to move '{}': {}", source, e))?;
    }

    Ok(())
}

#[tauri::command]
pub async fn delete_files(paths: Vec<String>) -> Result<(), String> {
    for path in &paths {
        let canonical = fs::canonicalize(path)
            .map_err(|e| format!("Invalid path '{}': {}", path, e))?;

        trash::delete(&canonical)
            .map_err(|e| format!("Failed to delete '{}': {}", path, e))?;
    }

    Ok(())
}

#[tauri::command]
pub async fn rename_file(path: String, new_name: String) -> Result<(), String> {
    if new_name.contains('/') || new_name.contains('\\') {
        return Err("File name cannot contain path separators".to_string());
    }

    if new_name.is_empty() {
        return Err("File name cannot be empty".to_string());
    }

    let src_path = fs::canonicalize(&path)
        .map_err(|e| format!("Invalid path: {}", e))?;

    let parent = src_path
        .parent()
        .ok_or_else(|| "Cannot determine parent directory".to_string())?;

    let target = parent.join(&new_name);

    if target.exists() {
        return Err(format!("'{}' already exists", new_name));
    }

    fs::rename(&src_path, &target)
        .map_err(|e| format!("Failed to rename: {}", e))?;

    Ok(())
}

#[tauri::command]
pub async fn create_directory(path: String) -> Result<(), String> {
    let target = Path::new(&path);
    let parent = target
        .parent()
        .ok_or_else(|| "Invalid path: no parent directory".to_string())?;
    let name = target
        .file_name()
        .ok_or_else(|| "Invalid path: no directory name".to_string())?;

    let canonical_parent =
        fs::canonicalize(parent).map_err(|e| format!("Invalid parent path: {}", e))?;
    let resolved = canonical_parent.join(name);

    fs::create_dir_all(&resolved)
        .map_err(|e| format!("Failed to create directory: {}", e))?;

    Ok(())
}

#[tauri::command]
pub async fn create_file(path: String) -> Result<(), String> {
    let target = Path::new(&path);
    let parent = target
        .parent()
        .ok_or_else(|| "Invalid path: no parent directory".to_string())?;
    let name = target
        .file_name()
        .ok_or_else(|| "Invalid path: no file name".to_string())?;

    let canonical_parent =
        fs::canonicalize(parent).map_err(|e| format!("Invalid parent path: {}", e))?;
    let resolved = canonical_parent.join(name);

    if resolved.exists() {
        return Err("File already exists".to_string());
    }

    fs::write(&resolved, "")
        .map_err(|e| format!("Failed to create file: {}", e))?;

    Ok(())
}

#[tauri::command]
pub async fn open_file(path: String) -> Result<(), String> {
    let canonical = fs::canonicalize(&path)
        .map_err(|e| format!("Invalid path: {}", e))?;

    open::that(&canonical)
        .map_err(|e| format!("Failed to open file: {}", e))?;

    Ok(())
}
