import { useEffect, useState } from "react";
import {
    Folder,
    HardDrive,
    Home,
    Download,
    FileText,
    Image,
    Music,
    Film,
    Star,
    ChevronDown,
    ChevronRight,
    Copy,
    FolderOpen,
} from "lucide-react";
import { useNavigationStore } from "@/stores/navigation-store";
import { usePreferencesStore } from "@/stores/preferences-store";
import { useClipboardStore } from "@/stores/clipboard-store";
import { getVolumes, getHomeDir, moveFiles, type Volume } from "@/lib/tauri-commands";
import { cn } from "@/lib/utils";
import { ContextMenu, type MenuItem } from "@/components/context-menu/context-menu";
import { TreeSection } from "./tree-section";

interface SidebarItem {
    name: string;
    path: string;
    icon: React.ReactNode;
}

export function Sidebar() {
    const { currentPath, navigate } = useNavigationStore();
    const { sidebarWidth, toggleSection, isSectionCollapsed } = usePreferencesStore();
    const _clipboard = useClipboardStore();
    const [volumes, setVolumes] = useState<Volume[]>([]);
    const [favorites, setFavorites] = useState<SidebarItem[]>([]);
    const [contextMenu, setContextMenu] = useState<{
        x: number;
        y: number;
        item: SidebarItem | null;
        type: "favorite" | "volume";
    } | null>(null);
    const [dragOverPath, setDragOverPath] = useState<string | null>(null);

    useEffect(() => {
        getHomeDir()
            .then((home) => {
                setFavorites([
                    { name: "Home", path: home, icon: <Home className="size-4" /> },
                    { name: "Desktop", path: `${home}/Desktop`, icon: <Folder className="size-4" /> },
                    { name: "Documents", path: `${home}/Documents`, icon: <FileText className="size-4" /> },
                    { name: "Downloads", path: `${home}/Downloads`, icon: <Download className="size-4" /> },
                    { name: "Pictures", path: `${home}/Pictures`, icon: <Image className="size-4" /> },
                    { name: "Music", path: `${home}/Music`, icon: <Music className="size-4" /> },
                    { name: "Videos", path: `${home}/Videos`, icon: <Film className="size-4" /> },
                ]);
            })
            .catch(console.error);

        getVolumes().then(setVolumes).catch(console.error);
    }, []);

    const favoritesCollapsed = isSectionCollapsed("favorites");
    const volumesCollapsed = isSectionCollapsed("volumes");

    const handleContextMenu = (
        event: React.MouseEvent,
        item: SidebarItem | null,
        type: "favorite" | "volume",
    ) => {
        event.preventDefault();
        event.stopPropagation();
        setContextMenu({ x: event.clientX, y: event.clientY, item, type });
    };

    const getContextMenuItems = (): MenuItem[] => {
        if (!contextMenu?.item) return [];

        const items: MenuItem[] = [
            {
                label: "Open",
                icon: <FolderOpen className="size-3.5" />,
                onClick: () => navigate(contextMenu.item!.path),
            },
            { separator: true as const },
            {
                label: "Copy Path",
                icon: <Copy className="size-3.5" />,
                onClick: () => {
                    navigator.clipboard.writeText(contextMenu.item!.path).catch(console.error);
                },
            },
        ];

        return items;
    };

    // Drag & drop: allow dropping files onto sidebar items
    const handleDragOver = (path: string, event: React.DragEvent) => {
        event.preventDefault();
        event.stopPropagation();
        event.dataTransfer.dropEffect = event.altKey ? "copy" : "move";
        setDragOverPath(path);
    };

    const handleDragLeave = () => {
        setDragOverPath(null);
    };

    const handleDrop = async (targetPath: string, event: React.DragEvent) => {
        event.preventDefault();
        event.stopPropagation();
        setDragOverPath(null);

        // Get dragged file paths from dataTransfer
        const pathsText = event.dataTransfer.getData("text/plain");
        if (!pathsText) return;

        const sources = pathsText.split("\n").filter(Boolean);
        if (sources.length === 0) return;

        try {
            if (event.altKey) {
                const { copyFiles } = await import("@/lib/tauri-commands");
                await copyFiles(sources, targetPath);
            } else {
                await moveFiles(sources, targetPath);
            }
        } catch (err) {
            console.error("Sidebar drop failed:", err);
        }
    };

    const renderSidebarItem = (item: SidebarItem, type: "favorite" | "volume") => (
        <li key={item.path}>
            <button
                onClick={() => navigate(item.path)}
                onContextMenu={(e) => handleContextMenu(e, item, type)}
                onDragOver={(e) => handleDragOver(item.path, e)}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(item.path, e)}
                className={cn(
                    "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm",
                    currentPath === item.path
                        ? "bg-accent text-accent-foreground font-medium"
                        : "hover:bg-accent/50",
                    dragOverPath === item.path && "ring-2 ring-inset ring-primary bg-primary/5",
                )}
            >
                {item.icon}
                {item.name}
            </button>
        </li>
    );

    return (
        <div
            className="flex h-full flex-col overflow-y-auto border-r border-border bg-sidebar text-sidebar-foreground"
            style={{ width: sidebarWidth, minWidth: sidebarWidth }}
        >
            {/* Favorites */}
            <div className="px-3 py-2">
                <button
                    onClick={() => toggleSection("favorites")}
                    className="mb-1 flex w-full items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground"
                >
                    {favoritesCollapsed ? (
                        <ChevronRight className="size-3" />
                    ) : (
                        <ChevronDown className="size-3" />
                    )}
                    <Star className="size-3" />
                    Favorites
                </button>
                {!favoritesCollapsed && (
                    <ul className="space-y-0.5">
                        {favorites.map((item) => renderSidebarItem(item, "favorite"))}
                    </ul>
                )}
            </div>

            {/* Navigation Tree */}
            <TreeSection volumes={volumes} />

            {/* Volumes */}
            <div className="px-3 py-2">
                <button
                    onClick={() => toggleSection("volumes")}
                    className="mb-1 flex w-full items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground"
                >
                    {volumesCollapsed ? (
                        <ChevronRight className="size-3" />
                    ) : (
                        <ChevronDown className="size-3" />
                    )}
                    <HardDrive className="size-3" />
                    Volumes
                </button>
                {!volumesCollapsed && (
                    <ul className="space-y-0.5">
                        {volumes.map((volume) =>
                            renderSidebarItem(
                                { name: volume.name || volume.path, path: volume.path, icon: <HardDrive className="size-4" /> },
                                "volume",
                            ),
                        )}
                    </ul>
                )}
            </div>

            {/* Context menu */}
            {contextMenu && (
                <ContextMenu
                    x={contextMenu.x}
                    y={contextMenu.y}
                    items={getContextMenuItems()}
                    onClose={() => setContextMenu(null)}
                />
            )}
        </div>
    );
}
