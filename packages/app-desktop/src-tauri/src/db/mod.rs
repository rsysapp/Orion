use std::fs;
use std::path::Path;

use stoolap::Database;

/// Initialize the stoolap database at the given app data directory.
///
/// Creates the directory if it doesn't exist, opens (or creates) the database
/// file, and ensures all tables and indexes are present.
pub fn init_database(app_data_dir: &Path) -> Result<Database, String> {
    // Ensure the app data directory exists
    fs::create_dir_all(app_data_dir)
        .map_err(|e| format!("Failed to create app data directory: {}", e))?;

    let db_path = app_data_dir.join("orion.db");
    let dsn = format!("file://{}", db_path.display());

    let db = Database::open(&dsn).map_err(|e| format!("Failed to open database: {}", e))?;

    create_tables(&db)?;
    create_indexes(&db)?;

    Ok(db)
}

/// Create all application tables if they don't already exist.
fn create_tables(db: &Database) -> Result<(), String> {
    db.execute(
        "CREATE TABLE IF NOT EXISTS settings (
            id INTEGER PRIMARY KEY AUTO_INCREMENT,
            setting_key TEXT NOT NULL,
            setting_value TEXT NOT NULL
        )",
        (),
    )
    .map_err(|e| format!("Failed to create settings table: {}", e))?;

    db.execute(
        "CREATE TABLE IF NOT EXISTS bookmarks (
            id INTEGER PRIMARY KEY AUTO_INCREMENT,
            name TEXT NOT NULL,
            path TEXT NOT NULL,
            icon TEXT,
            sort_order INTEGER DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )",
        (),
    )
    .map_err(|e| format!("Failed to create bookmarks table: {}", e))?;

    db.execute(
        "CREATE TABLE IF NOT EXISTS file_tags (
            id INTEGER PRIMARY KEY AUTO_INCREMENT,
            path TEXT NOT NULL,
            tag TEXT NOT NULL,
            color TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )",
        (),
    )
    .map_err(|e| format!("Failed to create file_tags table: {}", e))?;

    db.execute(
        "CREATE TABLE IF NOT EXISTS search_history (
            id INTEGER PRIMARY KEY AUTO_INCREMENT,
            query TEXT NOT NULL,
            search_path TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )",
        (),
    )
    .map_err(|e| format!("Failed to create search_history table: {}", e))?;

    Ok(())
}

/// Create indexes for efficient querying.
fn create_indexes(db: &Database) -> Result<(), String> {
    db.execute(
        "CREATE INDEX IF NOT EXISTS idx_settings_key ON settings(setting_key)",
        (),
    )
    .map_err(|e| format!("Failed to create settings key index: {}", e))?;

    db.execute(
        "CREATE INDEX IF NOT EXISTS idx_file_tags_path ON file_tags(path)",
        (),
    )
    .map_err(|e| format!("Failed to create file_tags path index: {}", e))?;

    db.execute(
        "CREATE INDEX IF NOT EXISTS idx_file_tags_tag ON file_tags(tag)",
        (),
    )
    .map_err(|e| format!("Failed to create file_tags tag index: {}", e))?;

    db.execute(
        "CREATE INDEX IF NOT EXISTS idx_search_history_created ON search_history(created_at)",
        (),
    )
    .map_err(|e| format!("Failed to create search_history index: {}", e))?;

    Ok(())
}
