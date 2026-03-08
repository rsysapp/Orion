import { create } from "zustand";

interface NavigationState {
    currentPath: string;
    history: string[];
    historyIndex: number;
    canGoBack: boolean;
    canGoForward: boolean;
    /** Monotonically increasing counter; bumped on every navigation to detect stale IPC results. */
    navigationVersion: number;
    navigate: (path: string) => void;
    goBack: () => void;
    goForward: () => void;
    goUp: () => void;
}

function getParentPath(path: string): string {
    if (path === "/" || path === "") return "/";
    const parts = path.replace(/\/$/, "").split("/");
    parts.pop();
    return parts.length === 1 ? "/" : parts.join("/");
}

export const useNavigationStore = create<NavigationState>((set, get) => ({
    currentPath: "",
    history: [],
    historyIndex: -1,
    canGoBack: false,
    canGoForward: false,
    navigationVersion: 0,

    navigate: (path: string) => {
        const { history, historyIndex, navigationVersion } = get();
        const newHistory = history.slice(0, historyIndex + 1);
        newHistory.push(path);

        set({
            currentPath: path,
            history: newHistory,
            historyIndex: newHistory.length - 1,
            canGoBack: newHistory.length > 1,
            canGoForward: false,
            navigationVersion: navigationVersion + 1,
        });
    },

    goBack: () => {
        const { history, historyIndex, navigationVersion } = get();
        if (historyIndex <= 0) return;

        const newIndex = historyIndex - 1;
        set({
            currentPath: history[newIndex],
            historyIndex: newIndex,
            canGoBack: newIndex > 0,
            canGoForward: true,
            navigationVersion: navigationVersion + 1,
        });
    },

    goForward: () => {
        const { history, historyIndex, navigationVersion } = get();
        if (historyIndex >= history.length - 1) return;

        const newIndex = historyIndex + 1;
        set({
            currentPath: history[newIndex],
            historyIndex: newIndex,
            canGoBack: true,
            canGoForward: newIndex < history.length - 1,
            navigationVersion: navigationVersion + 1,
        });
    },

    goUp: () => {
        const { currentPath, navigate } = get();
        const parent = getParentPath(currentPath);
        if (parent !== currentPath) {
            navigate(parent);
        }
    },
}));
