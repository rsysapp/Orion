use notify_debouncer_mini::{new_debouncer, DebouncedEventKind};
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tauri::{AppHandle, Emitter};

/// Payload emitted to the frontend when a watched directory changes.
#[derive(Debug, Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DirectoryChangedEvent {
    pub path: String,
}

/// Holds an active debounced watcher for a single directory.
struct WatchEntry {
    /// Keep the debouncer alive — dropping it stops the watch.
    _debouncer: notify_debouncer_mini::Debouncer<notify::RecommendedWatcher>,
}

/// Manages all active directory watchers.
///
/// Stored as Tauri managed state so it persists across IPC calls.
pub struct WatcherState {
    watchers: Mutex<HashMap<PathBuf, WatchEntry>>,
}

impl WatcherState {
    pub fn new() -> Self {
        Self {
            watchers: Mutex::new(HashMap::new()),
        }
    }

    /// Start watching a directory. If already watching, the old watcher is
    /// replaced (which stops it first).
    pub fn watch(&self, path: PathBuf, app: AppHandle) -> Result<(), String> {
        let canonical = std::fs::canonicalize(&path)
            .map_err(|e| format!("Cannot canonicalize path: {}", e))?;

        // Emit path as owned String to avoid lifetime issues in the closure.
        let emit_path = canonical.to_string_lossy().to_string();

        let mut debouncer = new_debouncer(
            Duration::from_millis(300),
            move |events: Result<Vec<notify_debouncer_mini::DebouncedEvent>, notify::Error>| {
                if let Ok(events) = events {
                    // Only emit if there are real change events (not just access).
                    let has_changes = events.iter().any(|e| e.kind == DebouncedEventKind::Any);
                    if has_changes {
                        let _ = app.emit(
                            "directory-changed",
                            DirectoryChangedEvent {
                                path: emit_path.clone(),
                            },
                        );
                    }
                }
            },
        )
        .map_err(|e| format!("Failed to create watcher: {}", e))?;

        // Watch the directory (non-recursive — we only care about the listed dir).
        debouncer
            .watcher()
            .watch(&canonical, notify::RecursiveMode::NonRecursive)
            .map_err(|e| format!("Failed to watch directory: {}", e))?;

        let mut watchers = self.watchers.lock().map_err(|e| e.to_string())?;
        watchers.insert(canonical, WatchEntry { _debouncer: debouncer });

        Ok(())
    }

    /// Stop watching a directory.
    pub fn unwatch(&self, path: &PathBuf) -> Result<(), String> {
        let canonical = std::fs::canonicalize(path)
            .map_err(|e| format!("Cannot canonicalize path: {}", e))?;

        let mut watchers = self.watchers.lock().map_err(|e| e.to_string())?;
        watchers.remove(&canonical);
        Ok(())
    }
}

// -- Tauri commands ----------------------------------------------------------

#[tauri::command]
pub async fn watch_directory(
    path: String,
    app: AppHandle,
    state: tauri::State<'_, Arc<WatcherState>>,
) -> Result<(), String> {
    state.watch(PathBuf::from(&path), app)
}

#[tauri::command]
pub async fn unwatch_directory(
    path: String,
    state: tauri::State<'_, Arc<WatcherState>>,
) -> Result<(), String> {
    state.unwatch(&PathBuf::from(&path))
}
