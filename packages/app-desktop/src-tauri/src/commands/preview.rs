use base64::{engine::general_purpose::STANDARD, Engine};
use image::ImageFormat;
use std::fs;
use std::io::Cursor;
use std::path::Path;

/// Maximum file size we'll attempt to thumbnail (50 MB).
const MAX_FILE_SIZE: u64 = 50 * 1024 * 1024;

/// Maximum allowed thumbnail dimension.
const MAX_THUMBNAIL_SIZE: u32 = 256;

/// Supported image extensions for thumbnail generation.
const SUPPORTED_EXTENSIONS: &[&str] = &["png", "jpg", "jpeg", "gif", "webp", "bmp"];

fn is_supported_image(path: &Path) -> bool {
    path.extension()
        .and_then(|ext| ext.to_str())
        .map(|ext| SUPPORTED_EXTENSIONS.contains(&ext.to_lowercase().as_str()))
        .unwrap_or(false)
}

#[tauri::command]
pub async fn get_thumbnail(path: String, size: u32) -> Result<String, String> {
    let canonical = fs::canonicalize(&path)
        .map_err(|e| format!("Invalid path: {e}"))?;

    if !is_supported_image(&canonical) {
        return Err("Not an image file".to_string());
    }

    // Safety: reject oversized files to prevent memory exhaustion
    let metadata = fs::metadata(&canonical)
        .map_err(|e| format!("Cannot read file metadata: {e}"))?;
    if metadata.len() > MAX_FILE_SIZE {
        return Err("File too large for thumbnail generation".to_string());
    }

    let thumb_size = size.min(MAX_THUMBNAIL_SIZE);

    // Offload CPU-intensive image work to a blocking thread
    let result = tauri::async_runtime::spawn_blocking(move || {
        let img = image::open(&canonical)
            .map_err(|e| format!("Cannot open image: {e}"))?;

        let thumbnail = img.resize(
            thumb_size,
            thumb_size,
            image::imageops::FilterType::Triangle,
        );

        let mut buffer = Cursor::new(Vec::new());
        thumbnail
            .write_to(&mut buffer, ImageFormat::Jpeg)
            .map_err(|e| format!("Cannot encode thumbnail: {e}"))?;

        Ok(STANDARD.encode(buffer.into_inner()))
    })
    .await
    .map_err(|e| format!("Thumbnail task failed: {e}"))?;

    result
}
