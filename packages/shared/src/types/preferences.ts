import type { SortConfig, ViewMode } from "./file-entry";

export interface UserPreferences {
    viewMode: ViewMode;
    sortConfig: SortConfig;
    showHiddenFiles: boolean;
    showFileExtensions: boolean;
    showPreviewPanel: boolean;
    sidebarWidth: number;
    previewPanelWidth: number;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
    viewMode: "list",
    sortConfig: { field: "name", direction: "asc" },
    showHiddenFiles: false,
    showFileExtensions: true,
    showPreviewPanel: true,
    sidebarWidth: 240,
    previewPanelWidth: 300,
};
