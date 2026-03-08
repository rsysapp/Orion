import { create } from "zustand";

export interface Tab {
    id: string;
    path: string;
    /** Display label derived from the path (last segment or volume name). */
    label: string;
}

interface TabsState {
    tabs: Tab[];
    activeTabId: string | null;
    addTab: (path: string) => void;
    removeTab: (tabId: string) => void;
    setActiveTab: (tabId: string) => void;
    updateTabPath: (tabId: string, path: string) => void;
}

const MAX_TABS = 50;

let nextId = 1;

function generateTabId(): string {
    return `tab-${nextId++}`;
}

function labelFromPath(path: string): string {
    if (path === "/" || path === "") return "/";
    // On Windows, handle drive roots like "C:\"
    if (/^[A-Z]:\\?$/i.test(path)) return path;
    const segments = path.replace(/[/\\]+$/, "").split(/[/\\]/);
    return segments[segments.length - 1] || "/";
}

export const useTabsStore = create<TabsState>((set, get) => ({
    tabs: [],
    activeTabId: null,

    addTab: (path: string) => {
        const { tabs, activeTabId } = get();

        // Evict the oldest non-active tab when at the limit
        let currentTabs = tabs;
        if (currentTabs.length >= MAX_TABS) {
            const inactiveIndex = currentTabs.findIndex(
                (t) => t.id !== activeTabId,
            );
            if (inactiveIndex === -1) return; // All tabs active — shouldn't happen
            currentTabs = currentTabs.filter((_, i) => i !== inactiveIndex);
        }

        const id = generateTabId();
        const tab: Tab = { id, path, label: labelFromPath(path) };
        set({
            tabs: [...currentTabs, tab],
            activeTabId: id,
        });
    },

    removeTab: (tabId: string) => {
        const { tabs, activeTabId } = get();
        const index = tabs.findIndex((t) => t.id === tabId);
        if (index === -1) return;

        const newTabs = tabs.filter((t) => t.id !== tabId);

        // If we closed the active tab, activate an adjacent one.
        let newActiveId = activeTabId;
        if (activeTabId === tabId) {
            if (newTabs.length === 0) {
                newActiveId = null;
            } else if (index >= newTabs.length) {
                newActiveId = newTabs[newTabs.length - 1].id;
            } else {
                newActiveId = newTabs[index].id;
            }
        }

        set({ tabs: newTabs, activeTabId: newActiveId });
    },

    setActiveTab: (tabId: string) => {
        set({ activeTabId: tabId });
    },

    updateTabPath: (tabId: string, path: string) => {
        set((state) => ({
            tabs: state.tabs.map((t) =>
                t.id === tabId
                    ? { ...t, path, label: labelFromPath(path) }
                    : t,
            ),
        }));
    },
}));
