mod commands;
mod db;
mod watcher;

use commands::{db as db_commands, directory, file_ops, preview};
use std::sync::Arc;
use watcher::WatcherState;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())

        .plugin(tauri_plugin_shell::init())
        .manage(Arc::new(WatcherState::new()))
        .setup(|app| {
            use tauri::Manager;
            let app_data_dir = app
                .path()
                .app_data_dir()
                .map_err(|e| format!("Failed to get app data dir: {}", e))?;
            let database = db::init_database(&app_data_dir)
                .map_err(|e| format!("Failed to initialize database: {}", e))?;
            app.manage(database);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            // Directory
            directory::read_directory,
            directory::get_volumes,
            directory::get_home_dir,
            directory::validate_path,
            directory::read_subdirectories,
            directory::get_directory_size,
            // File operations
            file_ops::copy_files,
            file_ops::move_files,
            file_ops::delete_files,
            file_ops::rename_file,
            file_ops::create_directory,
            file_ops::create_file,
            file_ops::open_file,
            file_ops::check_conflicts,
            // Watcher
            watcher::watch_directory,
            watcher::unwatch_directory,
            // Preview
            preview::get_thumbnail,
            // Database: settings
            db_commands::get_setting,
            db_commands::set_setting,
            db_commands::delete_setting,
            db_commands::get_all_settings,
            // Database: bookmarks
            db_commands::get_bookmarks,
            db_commands::add_bookmark,
            db_commands::remove_bookmark,
            db_commands::reorder_bookmark,
            // Database: file tags
            db_commands::get_tags_for_path,
            db_commands::get_paths_for_tag,
            db_commands::add_tag,
            db_commands::remove_tag,
            db_commands::get_all_tags,
            // Database: search history
            db_commands::add_search,
            db_commands::get_search_history,
            db_commands::clear_search_history,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Orion Explorer");
}
