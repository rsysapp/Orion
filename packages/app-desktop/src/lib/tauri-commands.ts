import { invoke } from "@tauri-apps/api/core";

export interface FileEntry {
    name: string;
    path: string;
    isDir: boolean;
    size: number;
    modified: number;
    extension: string | null;
    isHidden: boolean;
    isSymlink: boolean;
}

export interface Volume {
    name: string;
    path: string;
    totalSpace: number;
    availableSpace: number;
    isRemovable: boolean;
}

export interface SubdirEntry {
    name: string;
    path: string;
    isHidden: boolean;
    isSymlink: boolean;
}

export interface CopyProgress {
    currentFile: string;
    filesDone: number;
    filesTotal: number;
    bytesDone: number;
    bytesTotal: number;
}

export interface ConflictInfo {
    sourcePath: string;
    sourceName: string;
    sourceSize: number;
    sourceIsDir: boolean;
    destPath: string;
    destSize: number;
}

export async function readDirectory(path: string): Promise<FileEntry[]> {
    return invoke<FileEntry[]>("read_directory", { path });
}

export async function getVolumes(): Promise<Volume[]> {
    return invoke<Volume[]>("get_volumes");
}

export async function getHomeDir(): Promise<string> {
    return invoke<string>("get_home_dir");
}

export async function checkConflicts(
    sources: string[],
    destination: string,
): Promise<ConflictInfo[]> {
    return invoke<ConflictInfo[]>("check_conflicts", { sources, destination });
}

export async function copyFiles(
    sources: string[],
    destination: string,
    skipPaths?: string[],
    renamePaths?: string[],
): Promise<void> {
    return invoke("copy_files", { sources, destination, skipPaths, renamePaths });
}

export async function moveFiles(
    sources: string[],
    destination: string,
    skipPaths?: string[],
    renamePaths?: string[],
): Promise<void> {
    return invoke("move_files", { sources, destination, skipPaths, renamePaths });
}

export async function deleteFiles(paths: string[]): Promise<void> {
    return invoke("delete_files", { paths });
}

export async function renameFile(
    path: string,
    newName: string,
): Promise<void> {
    return invoke("rename_file", { path, newName });
}

export async function createDirectory(path: string): Promise<void> {
    return invoke("create_directory", { path });
}

export async function createFile(path: string): Promise<void> {
    return invoke("create_file", { path });
}

export async function openFile(path: string): Promise<void> {
    return invoke("open_file", { path });
}

export async function validatePath(path: string): Promise<boolean> {
    return invoke<boolean>("validate_path", { path });
}

export async function readSubdirectories(path: string): Promise<SubdirEntry[]> {
    return invoke<SubdirEntry[]>("read_subdirectories", { path });
}

export async function getDirectorySize(path: string): Promise<number> {
    return invoke<number>("get_directory_size", { path });
}

export async function watchDirectory(path: string): Promise<void> {
    return invoke("watch_directory", { path });
}

export async function unwatchDirectory(path: string): Promise<void> {
    return invoke("unwatch_directory", { path });
}

export async function getThumbnail(path: string, size: number = 128): Promise<string> {
    return invoke<string>("get_thumbnail", { path, size });
}

// ---------------------------------------------------------------------------
// Database: Settings
// ---------------------------------------------------------------------------

export async function getSetting(key: string): Promise<string | null> {
    return invoke<string | null>("get_setting", { key });
}

export async function setSetting(key: string, value: string): Promise<void> {
    return invoke("set_setting", { key, value });
}

export async function deleteSetting(key: string): Promise<void> {
    return invoke("delete_setting", { key });
}

export async function getAllSettings(): Promise<[string, string][]> {
    return invoke<[string, string][]>("get_all_settings");
}

// ---------------------------------------------------------------------------
// Database: Bookmarks
// ---------------------------------------------------------------------------

export interface Bookmark {
    id: number;
    name: string;
    path: string;
    icon: string | null;
    sortOrder: number;
}

export async function getBookmarks(): Promise<Bookmark[]> {
    return invoke<Bookmark[]>("get_bookmarks");
}

export async function addBookmark(
    name: string,
    path: string,
    icon?: string,
): Promise<number> {
    return invoke<number>("add_bookmark", { name, path, icon });
}

export async function removeBookmark(id: number): Promise<void> {
    return invoke("remove_bookmark", { id });
}

export async function reorderBookmark(id: number, sortOrder: number): Promise<void> {
    return invoke("reorder_bookmark", { id, sortOrder });
}

// ---------------------------------------------------------------------------
// Database: File Tags
// ---------------------------------------------------------------------------

export interface FileTag {
    id: number;
    path: string;
    tag: string;
    color: string | null;
}

export async function getTagsForPath(path: string): Promise<FileTag[]> {
    return invoke<FileTag[]>("get_tags_for_path", { path });
}

export async function getPathsForTag(tag: string): Promise<string[]> {
    return invoke<string[]>("get_paths_for_tag", { tag });
}

export async function addTag(
    path: string,
    tag: string,
    color?: string,
): Promise<number> {
    return invoke<number>("add_tag", { path, tag, color });
}

export async function removeTag(id: number): Promise<void> {
    return invoke("remove_tag", { id });
}

export async function getAllTags(): Promise<string[]> {
    return invoke<string[]>("get_all_tags");
}

// ---------------------------------------------------------------------------
// Database: Search History
// ---------------------------------------------------------------------------

export interface SearchEntry {
    id: number;
    query: string;
    searchPath: string | null;
}

export async function addSearch(
    query: string,
    searchPath?: string,
): Promise<void> {
    return invoke("add_search", { query, searchPath });
}

export async function getSearchHistory(limit: number = 50): Promise<SearchEntry[]> {
    return invoke<SearchEntry[]>("get_search_history", { limit });
}

export async function clearSearchHistory(): Promise<void> {
    return invoke("clear_search_history");
}
