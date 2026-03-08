import { create } from "zustand";
import { setSetting, getAllSettings } from "@/lib/tauri-commands";

type ViewMode = "list" | "grid";
type SortField = "name" | "size" | "modified" | "extension";
type SortDirection = "asc" | "desc";

interface ColumnWidths {
    name: number;
    size: number;
    modified: number;
}

interface PreferencesState {
    initialized: boolean;
    viewMode: ViewMode;
    sortField: SortField;
    sortDirection: SortDirection;
    showHiddenFiles: boolean;
    showPreviewPanel: boolean;
    sidebarWidth: number;
    collapsedSections: Record<string, boolean>;
    columnWidths: ColumnWidths;
    lastPath: string;
    initPreferences: () => Promise<void>;
    setViewMode: (mode: ViewMode) => void;
    setSortField: (field: SortField) => void;
    toggleSortDirection: () => void;
    toggleHiddenFiles: () => void;
    togglePreviewPanel: () => void;
    setSidebarWidth: (width: number) => void;
    toggleSection: (section: string) => void;
    isSectionCollapsed: (section: string) => boolean;
    setColumnWidth: (column: keyof ColumnWidths, width: number) => void;
    setLastPath: (path: string) => void;
}

// Prefix for all preference keys in the settings table
const PREFIX = "pref:";

// Debounced persistence — batches rapid changes (e.g. sidebar drag-resize)
// into a single IPC call per key within a 300ms window.
const persistTimers = new Map<string, ReturnType<typeof setTimeout>>();

/** Persist a single preference to the database (debounced, fire-and-forget). */
function persist(key: string, value: unknown) {
    const existing = persistTimers.get(key);
    if (existing !== undefined) {
        clearTimeout(existing);
    }
    persistTimers.set(
        key,
        setTimeout(() => {
            persistTimers.delete(key);
            setSetting(`${PREFIX}${key}`, JSON.stringify(value)).catch((err) => {
                console.error(`Failed to persist preference ${key}:`, err);
            });
        }, 300),
    );
}

export const usePreferencesStore = create<PreferencesState>((set, get) => ({
    initialized: false,
    viewMode: "list",
    sortField: "name",
    sortDirection: "asc",
    showHiddenFiles: false,
    showPreviewPanel: false,
    sidebarWidth: 240,
    collapsedSections: {},
    columnWidths: { name: 0, size: 80, modified: 160 },
    lastPath: "",

    initPreferences: async () => {
        try {
            const settings = await getAllSettings();
            const map = new Map(settings);

            const parse = <T>(key: string, fallback: T): T => {
                const raw = map.get(`${PREFIX}${key}`);
                if (raw === undefined) return fallback;
                try {
                    return JSON.parse(raw) as T;
                } catch {
                    return fallback;
                }
            };

            set({
                initialized: true,
                viewMode: parse<ViewMode>("viewMode", "list"),
                sortField: parse<SortField>("sortField", "name"),
                sortDirection: parse<SortDirection>("sortDirection", "asc"),
                showHiddenFiles: parse<boolean>("showHiddenFiles", false),
                showPreviewPanel: parse<boolean>("showPreviewPanel", false),
                sidebarWidth: parse<number>("sidebarWidth", 240),
                collapsedSections: parse<Record<string, boolean>>("collapsedSections", {}),
                columnWidths: parse<ColumnWidths>("columnWidths", { name: 0, size: 80, modified: 160 }),
                lastPath: parse<string>("lastPath", ""),
            });
        } catch (err) {
            console.error("Failed to load preferences from database:", err);
            set({ initialized: true });
        }
    },

    setViewMode: (mode) => {
        set({ viewMode: mode });
        persist("viewMode", mode);
    },

    setSortField: (field) => {
        set((state) => {
            const newDirection =
                state.sortField === field
                    ? state.sortDirection === "asc"
                        ? "desc"
                        : "asc"
                    : "asc";
            persist("sortField", field);
            persist("sortDirection", newDirection);
            return { sortField: field, sortDirection: newDirection };
        });
    },

    toggleSortDirection: () => {
        set((state) => {
            const newDirection = state.sortDirection === "asc" ? "desc" : "asc";
            persist("sortDirection", newDirection);
            return { sortDirection: newDirection };
        });
    },

    toggleHiddenFiles: () => {
        set((state) => {
            const newVal = !state.showHiddenFiles;
            persist("showHiddenFiles", newVal);
            return { showHiddenFiles: newVal };
        });
    },

    togglePreviewPanel: () => {
        set((state) => {
            const newVal = !state.showPreviewPanel;
            persist("showPreviewPanel", newVal);
            return { showPreviewPanel: newVal };
        });
    },

    setSidebarWidth: (width) => {
        set({ sidebarWidth: width });
        persist("sidebarWidth", width);
    },

    toggleSection: (section) => {
        set((state) => {
            const newSections = {
                ...state.collapsedSections,
                [section]: !state.collapsedSections[section],
            };
            persist("collapsedSections", newSections);
            return { collapsedSections: newSections };
        });
    },

    isSectionCollapsed: (section) => {
        return get().collapsedSections[section] ?? false;
    },

    setColumnWidth: (column, width) => {
        set((state) => {
            const newWidths = { ...state.columnWidths, [column]: width };
            persist("columnWidths", newWidths);
            return { columnWidths: newWidths };
        });
    },

    setLastPath: (path) => {
        set({ lastPath: path });
        persist("lastPath", path);
    },
}));
