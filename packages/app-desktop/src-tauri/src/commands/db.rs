use serde::{Deserialize, Serialize};
use stoolap::Database;

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Bookmark {
    pub id: i64,
    pub name: String,
    pub path: String,
    pub icon: Option<String>,
    pub sort_order: i64,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct FileTag {
    pub id: i64,
    pub path: String,
    pub tag: String,
    pub color: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct SearchEntry {
    pub id: i64,
    pub query: String,
    pub search_path: Option<String>,
}

// ---------------------------------------------------------------------------
// Settings commands
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn get_setting(
    db: tauri::State<'_, Database>,
    key: String,
) -> Result<Option<String>, String> {
    if key.is_empty() {
        return Err("Setting key cannot be empty".to_string());
    }
    let db = db.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        let result: Option<String> = db
            .query_opt("SELECT setting_value FROM settings WHERE setting_key = $1", (key,))
            .map_err(|e| e.to_string())?;
        Ok(result)
    })
    .await
    .map_err(|e| format!("Task failed: {}", e))?
}

#[tauri::command]
pub async fn set_setting(
    db: tauri::State<'_, Database>,
    key: String,
    value: String,
) -> Result<(), String> {
    if key.is_empty() {
        return Err("Setting key cannot be empty".to_string());
    }
    if key.len() > 256 {
        return Err("Setting key too long (max 256 characters)".to_string());
    }
    let db = db.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        // Upsert: delete existing then insert (stoolap may not support ON CONFLICT)
        db.execute("DELETE FROM settings WHERE setting_key = $1", (key.clone(),))
            .map_err(|e| e.to_string())?;
        db.execute(
            "INSERT INTO settings (setting_key, setting_value) VALUES ($1, $2)",
            (key, value),
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    })
    .await
    .map_err(|e| format!("Task failed: {}", e))?
}

#[tauri::command]
pub async fn delete_setting(
    db: tauri::State<'_, Database>,
    key: String,
) -> Result<(), String> {
    let db = db.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        db.execute("DELETE FROM settings WHERE setting_key = $1", (key,))
            .map_err(|e| e.to_string())?;
        Ok(())
    })
    .await
    .map_err(|e| format!("Task failed: {}", e))?
}

#[tauri::command]
pub async fn get_all_settings(
    db: tauri::State<'_, Database>,
) -> Result<Vec<(String, String)>, String> {
    let db = db.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        let rows = db
            .query("SELECT setting_key, setting_value FROM settings", ())
            .map_err(|e| e.to_string())?;

        let mut results = Vec::new();
        for row in rows {
            let row = row.map_err(|e| e.to_string())?;
            let key: String = row.get(0).map_err(|e| e.to_string())?;
            let value: String = row.get(1).map_err(|e| e.to_string())?;
            results.push((key, value));
        }
        Ok(results)
    })
    .await
    .map_err(|e| format!("Task failed: {}", e))?
}

// ---------------------------------------------------------------------------
// Bookmark commands
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn get_bookmarks(
    db: tauri::State<'_, Database>,
) -> Result<Vec<Bookmark>, String> {
    let db = db.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        let rows = db
            .query(
                "SELECT id, name, path, icon, sort_order FROM bookmarks ORDER BY sort_order",
                (),
            )
            .map_err(|e| e.to_string())?;

        let mut results = Vec::new();
        for row in rows {
            let row = row.map_err(|e| e.to_string())?;
            results.push(Bookmark {
                id: row.get(0).map_err(|e| e.to_string())?,
                name: row.get(1).map_err(|e| e.to_string())?,
                path: row.get(2).map_err(|e| e.to_string())?,
                icon: row.get(3).ok(),
                sort_order: row.get::<i64>(4).unwrap_or(0),
            });
        }
        Ok(results)
    })
    .await
    .map_err(|e| format!("Task failed: {}", e))?
}

#[tauri::command]
pub async fn add_bookmark(
    db: tauri::State<'_, Database>,
    name: String,
    path: String,
    icon: Option<String>,
) -> Result<i64, String> {
    if name.is_empty() || path.is_empty() {
        return Err("Bookmark name and path cannot be empty".to_string());
    }
    let db = db.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        // Get current max sort_order to append at the end
        let max_order: i64 = db
            .query_opt("SELECT MAX(sort_order) FROM bookmarks", ())
            .map_err(|e| e.to_string())?
            .unwrap_or(0);

        match icon {
            Some(ref icon_val) => {
                db.execute(
                    "INSERT INTO bookmarks (name, path, icon, sort_order) VALUES ($1, $2, $3, $4)",
                    (name, path, icon_val.clone(), max_order + 1),
                )
                .map_err(|e| e.to_string())?;
            }
            None => {
                db.execute(
                    "INSERT INTO bookmarks (name, path, sort_order) VALUES ($1, $2, $3)",
                    (name, path, max_order + 1),
                )
                .map_err(|e| e.to_string())?;
            }
        }

        // Return the newly created ID
        let id: i64 = db
            .query_one("SELECT MAX(id) FROM bookmarks", ())
            .map_err(|e| e.to_string())?;
        Ok(id)
    })
    .await
    .map_err(|e| format!("Task failed: {}", e))?
}

#[tauri::command]
pub async fn remove_bookmark(
    db: tauri::State<'_, Database>,
    id: i64,
) -> Result<(), String> {
    let db = db.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        db.execute("DELETE FROM bookmarks WHERE id = $1", (id,))
            .map_err(|e| e.to_string())?;
        Ok(())
    })
    .await
    .map_err(|e| format!("Task failed: {}", e))?
}

#[tauri::command]
pub async fn reorder_bookmark(
    db: tauri::State<'_, Database>,
    id: i64,
    sort_order: i32,
) -> Result<(), String> {
    let db = db.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        db.execute(
            "UPDATE bookmarks SET sort_order = $1 WHERE id = $2",
            (sort_order, id),
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    })
    .await
    .map_err(|e| format!("Task failed: {}", e))?
}

// ---------------------------------------------------------------------------
// File tag commands
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn get_tags_for_path(
    db: tauri::State<'_, Database>,
    path: String,
) -> Result<Vec<FileTag>, String> {
    let db = db.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        let rows = db
            .query(
                "SELECT id, path, tag, color FROM file_tags WHERE path = $1",
                (path,),
            )
            .map_err(|e| e.to_string())?;

        let mut results = Vec::new();
        for row in rows {
            let row = row.map_err(|e| e.to_string())?;
            results.push(FileTag {
                id: row.get(0).map_err(|e| e.to_string())?,
                path: row.get(1).map_err(|e| e.to_string())?,
                tag: row.get(2).map_err(|e| e.to_string())?,
                color: row.get(3).ok(),
            });
        }
        Ok(results)
    })
    .await
    .map_err(|e| format!("Task failed: {}", e))?
}

#[tauri::command]
pub async fn get_paths_for_tag(
    db: tauri::State<'_, Database>,
    tag: String,
) -> Result<Vec<String>, String> {
    let db = db.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        let rows = db
            .query(
                "SELECT path FROM file_tags WHERE tag = $1",
                (tag,),
            )
            .map_err(|e| e.to_string())?;

        let mut results = Vec::new();
        for row in rows {
            let row = row.map_err(|e| e.to_string())?;
            let path: String = row.get(0).map_err(|e| e.to_string())?;
            results.push(path);
        }
        Ok(results)
    })
    .await
    .map_err(|e| format!("Task failed: {}", e))?
}

#[tauri::command]
pub async fn add_tag(
    db: tauri::State<'_, Database>,
    path: String,
    tag: String,
    color: Option<String>,
) -> Result<i64, String> {
    if path.is_empty() || tag.is_empty() {
        return Err("Path and tag cannot be empty".to_string());
    }
    let db = db.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        match color {
            Some(ref color_val) => {
                db.execute(
                    "INSERT INTO file_tags (path, tag, color) VALUES ($1, $2, $3)",
                    (path, tag, color_val.clone()),
                )
                .map_err(|e| e.to_string())?;
            }
            None => {
                db.execute(
                    "INSERT INTO file_tags (path, tag) VALUES ($1, $2)",
                    (path, tag),
                )
                .map_err(|e| e.to_string())?;
            }
        }

        let id: i64 = db
            .query_one("SELECT MAX(id) FROM file_tags", ())
            .map_err(|e| e.to_string())?;
        Ok(id)
    })
    .await
    .map_err(|e| format!("Task failed: {}", e))?
}

#[tauri::command]
pub async fn remove_tag(
    db: tauri::State<'_, Database>,
    id: i64,
) -> Result<(), String> {
    let db = db.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        db.execute("DELETE FROM file_tags WHERE id = $1", (id,))
            .map_err(|e| e.to_string())?;
        Ok(())
    })
    .await
    .map_err(|e| format!("Task failed: {}", e))?
}

#[tauri::command]
pub async fn get_all_tags(
    db: tauri::State<'_, Database>,
) -> Result<Vec<String>, String> {
    let db = db.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        let rows = db
            .query("SELECT DISTINCT tag FROM file_tags ORDER BY tag", ())
            .map_err(|e| e.to_string())?;

        let mut results = Vec::new();
        for row in rows {
            let row = row.map_err(|e| e.to_string())?;
            let tag: String = row.get(0).map_err(|e| e.to_string())?;
            results.push(tag);
        }
        Ok(results)
    })
    .await
    .map_err(|e| format!("Task failed: {}", e))?
}

// ---------------------------------------------------------------------------
// Search history commands
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn add_search(
    db: tauri::State<'_, Database>,
    query: String,
    search_path: Option<String>,
) -> Result<(), String> {
    if query.is_empty() {
        return Err("Search query cannot be empty".to_string());
    }
    let db = db.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        match search_path {
            Some(ref sp) => {
                db.execute(
                    "INSERT INTO search_history (query, search_path) VALUES ($1, $2)",
                    (query, sp.clone()),
                )
                .map_err(|e| e.to_string())?;
            }
            None => {
                db.execute(
                    "INSERT INTO search_history (query) VALUES ($1)",
                    (query,),
                )
                .map_err(|e| e.to_string())?;
            }
        }
        Ok(())
    })
    .await
    .map_err(|e| format!("Task failed: {}", e))?
}

#[tauri::command]
pub async fn get_search_history(
    db: tauri::State<'_, Database>,
    limit: i64,
) -> Result<Vec<SearchEntry>, String> {
    // Cap limit to a reasonable maximum to prevent abuse
    let capped_limit = limit.clamp(1, 1000);
    let db = db.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        // Use format! for LIMIT since it's a validated i64, not user-controlled text
        let sql = format!(
            "SELECT id, query, search_path FROM search_history ORDER BY id DESC LIMIT {}",
            capped_limit
        );

        let rows = db.query(&sql, ()).map_err(|e| e.to_string())?;

        let mut results = Vec::new();
        for row in rows {
            let row = row.map_err(|e| e.to_string())?;
            results.push(SearchEntry {
                id: row.get(0).map_err(|e| e.to_string())?,
                query: row.get(1).map_err(|e| e.to_string())?,
                search_path: row.get(2).ok(),
            });
        }
        Ok(results)
    })
    .await
    .map_err(|e| format!("Task failed: {}", e))?
}

#[tauri::command]
pub async fn clear_search_history(
    db: tauri::State<'_, Database>,
) -> Result<(), String> {
    let db = db.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        db.execute("DELETE FROM search_history", ())
            .map_err(|e| e.to_string())?;
        Ok(())
    })
    .await
    .map_err(|e| format!("Task failed: {}", e))?
}
