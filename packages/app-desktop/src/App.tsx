import { useEffect } from "react";
import { Sidebar } from "@/components/sidebar/sidebar";
import { Toolbar } from "@/components/toolbar/toolbar";
import { TabBar } from "@/components/toolbar/tab-bar";
import { FileList } from "@/components/file-list/file-list";
import { PreviewPanel } from "@/components/preview/preview-panel";
import { usePreferencesStore } from "@/stores/preferences-store";
import { useNavigationStore } from "@/stores/navigation-store";
import { useTabsStore } from "@/stores/tabs-store";
import { useTreeStore } from "@/stores/tree-store";
import { getHomeDir } from "@/lib/tauri-commands";

export function App() {
    const showPreviewPanel = usePreferencesStore(
        (state) => state.showPreviewPanel,
    );
    const _sidebarWidth = usePreferencesStore((state) => state.sidebarWidth);
    const lastPath = usePreferencesStore((state) => state.lastPath);
    const setLastPath = usePreferencesStore((state) => state.setLastPath);
    const navigate = useNavigationStore((state) => state.navigate);
    const currentPath = useNavigationStore((state) => state.currentPath);
    const { tabs, activeTabId, addTab, updateTabPath } = useTabsStore();
    const initPreferences = usePreferencesStore((state) => state.initPreferences);
    const initTree = useTreeStore((state) => state.initTree);

    // Load persisted state from the database on mount
    useEffect(() => {
        initPreferences();
        initTree();
    }, []); // Intentionally run only on mount

    // Initialize with last-visited path or home directory, and create the
    // first tab.
    useEffect(() => {
        async function init() {
            if (currentPath) return; // Already navigated

            let startPath = lastPath || "/";
            if (!lastPath) {
                try {
                    startPath = await getHomeDir();
                } catch (err) {
                    console.error("Failed to get home directory:", err);
                }
            }

            navigate(startPath);
            // Create the initial tab if none exist.
            if (tabs.length === 0) {
                addTab(startPath);
            }
        }
        init();
    }, []); // Intentionally run only on mount

    // Keep the active tab in sync when navigation changes.
    useEffect(() => {
        if (currentPath && activeTabId) {
            updateTabPath(activeTabId, currentPath);
            setLastPath(currentPath);
        }
    }, [currentPath, activeTabId, updateTabPath, setLastPath]);

    return (
        <div className="flex h-screen w-screen flex-col overflow-hidden bg-background text-foreground">
            {/* Tab bar */}
            <TabBar />

            {/* Toolbar: address bar, navigation */}
            <Toolbar />

            {/* Main content area */}
            <div className="flex flex-1 overflow-hidden">
                {/* Sidebar: favorites, volumes */}
                <Sidebar />

                {/* Resize handle for sidebar */}
                <SidebarResizeHandle />

                {/* File list */}
                <div className="flex-1 overflow-hidden">
                    <FileList />
                </div>

                {/* Preview panel */}
                {showPreviewPanel && <PreviewPanel />}
            </div>
        </div>
    );
}

function SidebarResizeHandle() {
    const { sidebarWidth, setSidebarWidth } = usePreferencesStore();

    const handleMouseDown = (event: React.MouseEvent) => {
        event.preventDefault();
        const startX = event.clientX;
        const startWidth = sidebarWidth;

        const handleMouseMove = (moveEvent: MouseEvent) => {
            const delta = moveEvent.clientX - startX;
            const newWidth = Math.min(400, Math.max(160, startWidth + delta));
            setSidebarWidth(newWidth);
        };

        const handleMouseUp = () => {
            document.removeEventListener("mousemove", handleMouseMove);
            document.removeEventListener("mouseup", handleMouseUp);
            document.body.style.cursor = "";
            document.body.style.userSelect = "";
        };

        document.body.style.cursor = "col-resize";
        document.body.style.userSelect = "none";
        document.addEventListener("mousemove", handleMouseMove);
        document.addEventListener("mouseup", handleMouseUp);
    };

    const handleDoubleClick = () => {
        // Toggle between collapsed (160) and default (240)
        setSidebarWidth(sidebarWidth <= 160 ? 240 : 160);
    };

    return (
        <div
            className="group relative flex w-1 cursor-col-resize items-center justify-center hover:bg-primary/20"
            onMouseDown={handleMouseDown}
            onDoubleClick={handleDoubleClick}
            title="Drag to resize sidebar"
        >
            <div className="h-8 w-0.5 rounded-full bg-border group-hover:bg-primary/50" />
        </div>
    );
}
