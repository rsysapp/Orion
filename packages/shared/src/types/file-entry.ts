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

export type SortField = "name" | "size" | "modified" | "extension";
export type SortDirection = "asc" | "desc";
export type ViewMode = "list" | "grid";

export interface SortConfig {
    field: SortField;
    direction: SortDirection;
}
