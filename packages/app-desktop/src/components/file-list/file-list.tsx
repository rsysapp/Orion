import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
    Folder,
    File,
    FileImage,
    FileText,
    FileCode,
    FileArchive,
    FileAudio,
    FileVideo,
    ArrowUp,
    ArrowDown,
    FolderOpen,
    AlertTriangle,
    ShieldAlert,
    FileQuestion,
    Copy,
    Scissors,
    Pencil,
    Trash2,
    ExternalLink,
    FolderPlus,
    FilePlus,
    ClipboardPaste,
    Eye,
    EyeOff,
    RefreshCw,
} from "lucide-react";
import { useNavigationStore } from "@/stores/navigation-store";
import { useSelectionStore } from "@/stores/selection-store";
import { usePreferencesStore } from "@/stores/preferences-store";
import { useClipboardStore } from "@/stores/clipboard-store";
import {
    readDirectory,
    renameFile,
    deleteFiles,
    createDirectory,
    createFile,
    openFile,
    copyFiles,
    moveFiles,
    checkConflicts,
    type FileEntry,
    type ConflictInfo,
} from "@/lib/tauri-commands";
import { cn, formatFileSize, formatDate, getFileIcon, getFileType } from "@/lib/utils";
import { ContextMenu, type MenuItem } from "@/components/context-menu/context-menu";
import { ProgressDialog } from "@/components/dialogs/progress-dialog";
import { ConflictDialog, type ConflictResult } from "@/components/dialogs/conflict-dialog";
import { DeleteConfirmDialog } from "@/components/dialogs/delete-confirm-dialog";
import { useFileWatcher } from "@/hooks/use-file-watcher";
import { useThumbnail } from "@/hooks/use-thumbnail";
import { Skeleton } from "@/components/ui/skeleton";

const ROW_HEIGHT = 28;
const GRID_ITEM_WIDTH = 160;
const GRID_ROW_HEIGHT = 180;
const GRID_GAP = 8;
const GRID_PADDING = 12; // p-3 = 12px

const iconMap: Record<string, React.ReactNode> = {
    folder: <Folder className="size-4 text-blue-500" />,
    image: <FileImage className="size-4 text-green-500" />,
    video: <FileVideo className="size-4 text-purple-500" />,
    audio: <FileAudio className="size-4 text-orange-500" />,
    pdf: <FileText className="size-4 text-red-500" />,
    archive: <FileArchive className="size-4 text-yellow-600" />,
    code: <FileCode className="size-4 text-cyan-500" />,
    text: <FileText className="size-4 text-muted-foreground" />,
    file: <File className="size-4 text-muted-foreground" />,
};

const gridIconMap: Record<string, React.ReactNode> = {
    folder: <Folder className="size-12 text-blue-500" />,
    image: <FileImage className="size-12 text-green-500" />,
    video: <FileVideo className="size-12 text-purple-500" />,
    audio: <FileAudio className="size-12 text-orange-500" />,
    pdf: <FileText className="size-12 text-red-500" />,
    archive: <FileArchive className="size-12 text-yellow-600" />,
    code: <FileCode className="size-12 text-cyan-500" />,
    text: <FileText className="size-12 text-muted-foreground" />,
    file: <File className="size-12 text-muted-foreground" />,
};

function GridItemThumbnail({ entry }: { entry: FileEntry }) {
    const iconCategory = getFileIcon(entry);
    const isImage = iconCategory === "image";
    const { thumbnailUrl, isLoading } = useThumbnail(entry.path, isImage);

    if (isImage && isLoading) {
        return (
            <div className="flex size-24 items-center justify-center">
                <div className="size-10 animate-pulse rounded bg-muted-foreground/15" />
            </div>
        );
    }

    if (thumbnailUrl) {
        return (
            <div className="flex size-24 items-center justify-center overflow-hidden rounded">
                <img
                    src={thumbnailUrl}
                    alt={entry.name}
                    className="max-h-24 max-w-24 object-contain"
                    draggable={false}
                />
            </div>
        );
    }

    return (
        <div className="flex size-24 items-center justify-center">
            {gridIconMap[iconCategory] ?? gridIconMap.file}
        </div>
    );
}

type SortField = "name" | "size" | "modified" | "extension";

function SortIcon({ field, currentField, direction }: {
    field: SortField;
    currentField: SortField;
    direction: "asc" | "desc";
}) {
    if (field !== currentField) return null;
    return direction === "asc"
        ? <ArrowUp className="ml-1 inline size-3" />
        : <ArrowDown className="ml-1 inline size-3" />;
}

export function FileList() {
    const { currentPath, navigate, goUp } = useNavigationStore();
    const { selectedFiles, selectedPaths, select, toggleSelect, selectAll, clearSelection, selectRange, setLastSelectedIndex, lastSelectedIndex } =
        useSelectionStore();
    const { viewMode, sortField, sortDirection, showHiddenFiles, setSortField, columnWidths, setColumnWidth, toggleHiddenFiles } =
        usePreferencesStore();
    const clipboard = useClipboardStore();

    const [entries, setEntries] = useState<FileEntry[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [renamingPath, setRenamingPath] = useState<string | null>(null);
    const [renameValue, setRenameValue] = useState("");
    const [renameError, setRenameError] = useState<string | null>(null);
    const [contextMenu, setContextMenu] = useState<{ x: number; y: number; type: "file" | "background" } | null>(null);
    const [focusedIndex, setFocusedIndex] = useState<number>(-1);
    const [progressOp, setProgressOp] = useState<"copy" | "move" | null>(null);
    const [pendingConflicts, setPendingConflicts] = useState<{
        conflicts: ConflictInfo[];
        operation: "copy" | "move";
        sources: string[];
    } | null>(null);
    const [dragOverTarget, setDragOverTarget] = useState<string | null>(null);
    const [draggedFiles, setDraggedFiles] = useState<FileEntry[] | null>(null);
    const [pendingDelete, setPendingDelete] = useState<FileEntry[] | null>(null);

    const parentRef = useRef<HTMLDivElement>(null);
    const gridParentRef = useRef<HTMLDivElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const renameInputRef = useRef<HTMLInputElement>(null);
    const dragPreviewRef = useRef<HTMLDivElement>(null);
    const [gridContainerWidth, setGridContainerWidth] = useState(0);

    const loadDirectory = useCallback(async () => {
        if (!currentPath) return;
        setLoading(true);
        setError(null);
        clearSelection();
        setRenamingPath(null);
        setContextMenu(null);

        try {
            const result = await readDirectory(currentPath);
            setEntries(result);
        } catch (err) {
            setError(String(err));
            setEntries([]);
        } finally {
            setLoading(false);
        }
    }, [currentPath, clearSelection]);

    useEffect(() => {
        loadDirectory();
    }, [loadDirectory]);

    // Auto-reload when external filesystem changes are detected.
    useFileWatcher(currentPath, loadDirectory);

    // Focus rename input when entering rename mode
    useEffect(() => {
        if (renamingPath && renameInputRef.current) {
            const input = renameInputRef.current;
            input.focus();
            // Select filename without extension
            const dotIndex = renameValue.lastIndexOf(".");
            if (dotIndex > 0) {
                input.setSelectionRange(0, dotIndex);
            } else {
                input.select();
            }
        }
    }, [renamingPath, renameValue]);

    // Filter and sort entries (memoized to avoid re-sorting on every render)
    const displayEntries = useMemo(() => {
        return entries
            .filter((entry) => showHiddenFiles || !entry.isHidden)
            .sort((a, b) => {
                if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
                let comparison = 0;
                switch (sortField) {
                    case "name":
                        comparison = a.name.localeCompare(b.name, undefined, { numeric: true });
                        break;
                    case "size":
                        comparison = a.size - b.size;
                        break;
                    case "modified":
                        comparison = a.modified - b.modified;
                        break;
                    case "extension":
                        comparison = (a.extension ?? "").localeCompare(b.extension ?? "");
                        break;
                }
                return sortDirection === "asc" ? comparison : -comparison;
            });
    }, [entries, showHiddenFiles, sortField, sortDirection]);

    const virtualizer = useVirtualizer({
        count: displayEntries.length,
        getScrollElement: () => parentRef.current,
        estimateSize: () => ROW_HEIGHT,
        overscan: 20,
    });

    // Track grid container width for virtualized grid layout
    useEffect(() => {
        const element = gridParentRef.current;
        if (!element || viewMode !== "grid") return;

        const observer = new ResizeObserver((observerEntries) => {
            const entry = observerEntries[0];
            if (entry) {
                setGridContainerWidth(entry.contentRect.width);
            }
        });
        observer.observe(element);
        return () => observer.disconnect();
    }, [viewMode]);

    const itemsPerRow = Math.max(1, Math.floor((gridContainerWidth - 2 * GRID_PADDING + GRID_GAP) / (GRID_ITEM_WIDTH + GRID_GAP)));
    const gridRowCount = Math.ceil(displayEntries.length / itemsPerRow);

    const gridVirtualizer = useVirtualizer({
        count: gridRowCount,
        getScrollElement: () => gridParentRef.current,
        estimateSize: () => GRID_ROW_HEIGHT,
        overscan: 5,
    });

    const isSelected = (entry: FileEntry) => selectedPaths.has(entry.path);

    const isCut = (entry: FileEntry) =>
        clipboard.operation === "cut" && clipboard.files.some((f) => f.path === entry.path);

    // ========================
    // Actions
    // ========================

    const startRename = (entry: FileEntry) => {
        setRenamingPath(entry.path);
        setRenameValue(entry.name);
        setRenameError(null);
    };

    const commitRename = async () => {
        if (!renamingPath || !renameValue.trim()) {
            setRenamingPath(null);
            return;
        }

        const originalEntry = entries.find((e) => e.path === renamingPath);
        if (!originalEntry || renameValue === originalEntry.name) {
            setRenamingPath(null);
            return;
        }

        try {
            await renameFile(renamingPath, renameValue.trim());
            setRenamingPath(null);
            setRenameError(null);
            await loadDirectory();
        } catch (err) {
            setRenameError(String(err));
        }
    };

    const handleDelete = () => {
        if (selectedFiles.length === 0) return;
        setPendingDelete([...selectedFiles]);
    };

    const confirmDelete = async () => {
        if (!pendingDelete || pendingDelete.length === 0) return;
        try {
            await deleteFiles(pendingDelete.map((f) => f.path));
            clearSelection();
            await loadDirectory();
        } catch (err) {
            console.error("Delete failed:", err);
        } finally {
            setPendingDelete(null);
        }
    };

    const handleCopy = () => {
        if (selectedFiles.length > 0) {
            clipboard.copy(selectedFiles);
        }
    };

    const handleCut = () => {
        if (selectedFiles.length > 0) {
            clipboard.cut(selectedFiles);
        }
    };

    const handlePaste = async () => {
        if (!clipboard.hasItems || !currentPath) return;
        const sources = clipboard.files.map((f) => f.path);
        const operation = clipboard.operation === "cut" ? "move" as const : "copy" as const;

        try {
            // Check for conflicts first
            const conflicts = await checkConflicts(sources, currentPath);
            if (conflicts.length > 0) {
                setPendingConflicts({ conflicts, operation, sources });
                return;
            }

            // No conflicts — proceed directly
            setProgressOp(operation);
            if (operation === "move") {
                await moveFiles(sources, currentPath);
                clipboard.clear();
            } else {
                await copyFiles(sources, currentPath);
            }
            setProgressOp(null);
            await loadDirectory();
        } catch (err) {
            setProgressOp(null);
            console.error("Paste failed:", err);
        }
    };

    const handleConflictResolved = async (result: ConflictResult) => {
        if (!pendingConflicts || !currentPath) return;
        const { operation, sources } = pendingConflicts;
        setPendingConflicts(null);

        try {
            setProgressOp(operation);
            if (operation === "move") {
                await moveFiles(sources, currentPath, result.skipPaths, result.renamePaths);
                clipboard.clear();
            } else {
                await copyFiles(sources, currentPath, result.skipPaths, result.renamePaths);
            }
            setProgressOp(null);
            await loadDirectory();
        } catch (err) {
            setProgressOp(null);
            console.error("Paste with resolution failed:", err);
        }
    };

    const handleNewFile = async () => {
        if (!currentPath) return;
        let name = "New File.txt";
        let counter = 1;
        const existingNames = new Set(entries.map((e) => e.name));
        while (existingNames.has(name)) {
            name = `New File ${counter++}.txt`;
        }

        const newPath = currentPath === "/" ? `/${name}` : `${currentPath}/${name}`;
        try {
            await createFile(newPath);
            await loadDirectory();
            setTimeout(() => {
                setRenamingPath(newPath);
                setRenameValue(name);
                setRenameError(null);
            }, 100);
        } catch (err) {
            console.error("Create file failed:", err);
        }
    };

    const handleNewFolder = async () => {
        if (!currentPath) return;
        let name = "New Folder";
        let counter = 1;
        const existingNames = new Set(entries.map((e) => e.name));
        while (existingNames.has(name)) {
            name = `New Folder ${counter++}`;
        }

        const newPath = currentPath === "/" ? `/${name}` : `${currentPath}/${name}`;
        try {
            await createDirectory(newPath);
            await loadDirectory();
            // After reload, find and start renaming the new folder
            // Use setTimeout to let state settle
            setTimeout(() => {
                setRenamingPath(newPath);
                setRenameValue(name);
                setRenameError(null);
            }, 100);
        } catch (err) {
            console.error("Create folder failed:", err);
        }
    };

    const handleOpen = (entry: FileEntry) => {
        if (entry.isDir) {
            navigate(entry.path);
        } else {
            openFile(entry.path).catch(console.error);
        }
    };

    const handleCopyPath = () => {
        if (selectedFiles.length > 0) {
            navigator.clipboard.writeText(selectedFiles[0].path).catch(console.error);
        }
    };

    // ========================
    // Drag & drop
    // ========================

    const handleDragStart = (entry: FileEntry, event: React.DragEvent) => {
        // If dragged item is not selected, select it first
        const filesToDrag = isSelected(entry) ? selectedFiles : [entry];
        if (!isSelected(entry)) {
            select(entry);
        }
        setDraggedFiles(filesToDrag);
        event.dataTransfer.effectAllowed = "copyMove";
        event.dataTransfer.setData("text/plain", filesToDrag.map((f) => f.path).join("\n"));

        // Use a lightweight drag preview instead of the full row element
        if (dragPreviewRef.current) {
            const preview = dragPreviewRef.current;
            const count = filesToDrag.length;
            const hasFolder = filesToDrag.some((f) => f.isDir);
            preview.textContent = count === 1
                ? filesToDrag[0].name
                : `${count} ${hasFolder ? "items" : "files"}`;
            preview.style.display = "flex";
            event.dataTransfer.setDragImage(preview, 0, 0);
            // Hide after the browser captures it
            requestAnimationFrame(() => {
                preview.style.display = "none";
            });
        }
    };

    const handleDragOver = (entry: FileEntry, event: React.DragEvent) => {
        if (!entry.isDir) return;
        event.preventDefault();
        event.stopPropagation();
        // Hold Alt/Option to copy instead of move
        event.dataTransfer.dropEffect = event.altKey ? "copy" : "move";
        setDragOverTarget(entry.path);
    };

    const handleDragLeave = () => {
        setDragOverTarget(null);
    };

    const handleDrop = async (targetEntry: FileEntry, event: React.DragEvent) => {
        event.preventDefault();
        event.stopPropagation();
        setDragOverTarget(null);

        if (!targetEntry.isDir || !draggedFiles || draggedFiles.length === 0) return;

        // Don't drop onto self
        if (draggedFiles.some((f) => f.path === targetEntry.path)) return;

        const sources = draggedFiles.map((f) => f.path);
        const isCopyOp = event.altKey;

        try {
            setProgressOp(isCopyOp ? "copy" : "move");
            if (isCopyOp) {
                await copyFiles(sources, targetEntry.path);
            } else {
                await moveFiles(sources, targetEntry.path);
            }
            setProgressOp(null);
            setDraggedFiles(null);
            await loadDirectory();
        } catch (err) {
            setProgressOp(null);
            console.error("Drop failed:", err);
        }
    };

    const handleDragEnd = () => {
        setDraggedFiles(null);
        setDragOverTarget(null);
    };

    // Handle drops on empty area (from OS)
    const handleBackgroundDragOver = (event: React.DragEvent) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
    };

    const handleBackgroundDrop = async (event: React.DragEvent) => {
        event.preventDefault();
        if (!currentPath) return;

        // Handle files dropped from OS
        const files = event.dataTransfer.files;
        if (files.length > 0) {
            // Tauri handles OS drag-drop via its own event system
            // This handles internal drag-to-background (move to current dir)
            return;
        }
    };

    // ========================
    // Click handlers
    // ========================

    const handleClick = (entry: FileEntry, index: number, event: React.MouseEvent) => {
        if (renamingPath) return; // Don't change selection while renaming

        if (event.shiftKey && lastSelectedIndex !== null) {
            selectRange(displayEntries, lastSelectedIndex, index);
        } else if (event.metaKey || event.ctrlKey) {
            toggleSelect(entry);
        } else {
            select(entry);
        }
        setLastSelectedIndex(index);
        setFocusedIndex(index);
    };

    const handleDoubleClick = (entry: FileEntry) => {
        if (renamingPath) return;
        handleOpen(entry);
    };

    // ========================
    // Context menu
    // ========================

    const handleContextMenu = (event: React.MouseEvent, entry?: FileEntry, index?: number) => {
        event.preventDefault();
        event.stopPropagation();

        if (entry && index !== undefined) {
            // If right-clicked item is not in selection, select it
            if (!isSelected(entry)) {
                select(entry);
                setLastSelectedIndex(index);
            }
            setContextMenu({ x: event.clientX, y: event.clientY, type: "file" });
        } else {
            clearSelection();
            setContextMenu({ x: event.clientX, y: event.clientY, type: "background" });
        }
    };

    const getFileContextMenuItems = (): MenuItem[] => {
        const singleFile = selectedFiles.length === 1 ? selectedFiles[0] : null;
        const isMac = navigator.platform.includes("Mac");
        const mod = isMac ? "⌘" : "Ctrl+";

        return [
            ...(singleFile ? [{
                label: "Open",
                icon: <ExternalLink className="size-3.5" />,
                onClick: () => handleOpen(singleFile),
            }] : []),
            { separator: true as const },
            {
                label: "Cut",
                icon: <Scissors className="size-3.5" />,
                shortcut: `${mod}X`,
                onClick: handleCut,
            },
            {
                label: "Copy",
                icon: <Copy className="size-3.5" />,
                shortcut: `${mod}C`,
                onClick: handleCopy,
            },
            { separator: true as const },
            ...(singleFile ? [{
                label: "Rename",
                icon: <Pencil className="size-3.5" />,
                shortcut: "F2",
                onClick: () => startRename(singleFile),
            }] : []),
            {
                label: "Delete",
                icon: <Trash2 className="size-3.5" />,
                shortcut: isMac ? "⌘⌫" : "Del",
                onClick: handleDelete,
                destructive: true,
            },
            { separator: true as const },
            ...(singleFile ? [{
                label: "Copy Path",
                onClick: handleCopyPath,
            }] : []),
        ];
    };

    const getBackgroundContextMenuItems = (): MenuItem[] => {
        const isMac = navigator.platform.includes("Mac");
        const mod = isMac ? "⌘" : "Ctrl+";

        return [
            {
                label: "New Folder",
                icon: <FolderPlus className="size-3.5" />,
                shortcut: `${mod}⇧N`,
                onClick: handleNewFolder,
            },
            {
                label: "New File",
                icon: <FilePlus className="size-3.5" />,
                onClick: handleNewFile,
            },
            { separator: true as const },
            {
                label: "Paste",
                icon: <ClipboardPaste className="size-3.5" />,
                shortcut: `${mod}V`,
                onClick: handlePaste,
                disabled: !clipboard.hasItems,
            },
            { separator: true as const },
            {
                label: showHiddenFiles ? "Hide Hidden Files" : "Show Hidden Files",
                icon: showHiddenFiles ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />,
                onClick: toggleHiddenFiles,
            },
            {
                label: "Refresh",
                icon: <RefreshCw className="size-3.5" />,
                shortcut: "F5",
                onClick: loadDirectory,
            },
        ];
    };

    // ========================
    // Keyboard navigation
    // ========================

    // Estimate number of columns in grid view for arrow key navigation.
    // Grid uses minmax(120px, 1fr), so we compute based on container width.
    const getGridColumns = () => {
        const container = containerRef.current;
        if (!container) return 1;
        // Subtract padding (p-3 = 12px each side = 24px) and gap (8px)
        const availableWidth = container.clientWidth - 24;
        // Each column is at least 120px with 8px gap
        return Math.max(1, Math.floor((availableWidth + 8) / (120 + 8)));
    };

    const navigateToIndex = (index: number, shiftKey: boolean) => {
        const clampedIndex = Math.max(0, Math.min(index, displayEntries.length - 1));
        setFocusedIndex(clampedIndex);
        if (shiftKey && lastSelectedIndex !== null) {
            selectRange(displayEntries, lastSelectedIndex, clampedIndex);
        } else {
            select(displayEntries[clampedIndex]);
            setLastSelectedIndex(clampedIndex);
        }
        // Scroll the appropriate virtualizer to keep the focused item visible
        if (viewMode === "list") {
            virtualizer.scrollToIndex(clampedIndex);
        } else if (viewMode === "grid") {
            const rowIndex = Math.floor(clampedIndex / itemsPerRow);
            gridVirtualizer.scrollToIndex(rowIndex);
        }
    };

    const handleKeyDown = (event: React.KeyboardEvent) => {
        const isMac = navigator.platform.includes("Mac");
        const mod = isMac ? event.metaKey : event.ctrlKey;

        // Ignore keyboard shortcuts while renaming
        if (renamingPath) return;

        switch (event.key) {
            case "ArrowDown": {
                event.preventDefault();
                if (viewMode === "grid") {
                    const cols = getGridColumns();
                    navigateToIndex(focusedIndex + cols, event.shiftKey);
                } else {
                    navigateToIndex(focusedIndex + 1, event.shiftKey);
                }
                break;
            }
            case "ArrowUp": {
                event.preventDefault();
                if (viewMode === "grid") {
                    const cols = getGridColumns();
                    navigateToIndex(focusedIndex - cols, event.shiftKey);
                } else {
                    navigateToIndex(focusedIndex - 1, event.shiftKey);
                }
                break;
            }
            case "ArrowRight": {
                if (viewMode === "grid") {
                    event.preventDefault();
                    navigateToIndex(focusedIndex + 1, event.shiftKey);
                }
                break;
            }
            case "ArrowLeft": {
                if (viewMode === "grid") {
                    event.preventDefault();
                    navigateToIndex(focusedIndex - 1, event.shiftKey);
                }
                break;
            }
            case "Enter": {
                event.preventDefault();
                if (selectedFiles.length === 1) {
                    handleOpen(selectedFiles[0]);
                }
                break;
            }
            case "Backspace": {
                if (!mod) {
                    event.preventDefault();
                    goUp();
                } else if (isMac) {
                    // Cmd+Backspace = delete on Mac
                    event.preventDefault();
                    handleDelete();
                }
                break;
            }
            case "Delete": {
                event.preventDefault();
                handleDelete();
                break;
            }
            case "F2": {
                event.preventDefault();
                if (selectedFiles.length === 1) {
                    startRename(selectedFiles[0]);
                }
                break;
            }
            case "F5": {
                event.preventDefault();
                loadDirectory();
                break;
            }
            case "Home": {
                event.preventDefault();
                if (displayEntries.length > 0) {
                    navigateToIndex(0, event.shiftKey);
                }
                break;
            }
            case "End": {
                event.preventDefault();
                const lastIndex = displayEntries.length - 1;
                if (lastIndex >= 0) {
                    navigateToIndex(lastIndex, event.shiftKey);
                }
                break;
            }
            case "a": {
                if (mod) {
                    event.preventDefault();
                    selectAll(displayEntries);
                }
                break;
            }
            case "c": {
                if (mod) {
                    event.preventDefault();
                    handleCopy();
                }
                break;
            }
            case "x": {
                if (mod) {
                    event.preventDefault();
                    handleCut();
                }
                break;
            }
            case "v": {
                if (mod) {
                    event.preventDefault();
                    handlePaste();
                }
                break;
            }
            case "N": {
                // Cmd/Ctrl+Shift+N = new folder
                if (mod && event.shiftKey) {
                    event.preventDefault();
                    handleNewFolder();
                }
                break;
            }
        }
    };

    // Column resize
    const handleColumnResizeStart = (column: keyof typeof columnWidths, event: React.MouseEvent) => {
        event.preventDefault();
        event.stopPropagation();
        const startX = event.clientX;
        const startWidth = columnWidths[column];

        const handleMouseMove = (moveEvent: MouseEvent) => {
            const delta = moveEvent.clientX - startX;
            setColumnWidth(column, Math.max(40, startWidth + delta));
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

    // ========================
    // Render states
    // ========================

    const isPermissionError = error?.toLowerCase().includes("permission") ||
        error?.toLowerCase().includes("access denied") ||
        error?.toLowerCase().includes("operation not permitted");
    const isNotFoundError = error?.toLowerCase().includes("no such file") ||
        error?.toLowerCase().includes("not found") ||
        error?.toLowerCase().includes("does not exist");

    if (loading) {
        return (
            <div className="flex h-full flex-col overflow-hidden">
                <div className="flex h-7 items-center border-b border-border bg-muted/50 px-2">
                    <Skeleton className="h-3 w-16" />
                    <Skeleton className="ml-auto h-3 w-10" />
                    <Skeleton className="ml-6 h-3 w-20" />
                </div>
                <div className="flex-1 px-2 pt-1">
                    {Array.from({ length: 10 }).map((_, i) => (
                        <div key={i} className="flex h-7 items-center gap-2" style={{ opacity: 1 - i * 0.08 }}>
                            <Skeleton className="size-4 rounded" />
                            <Skeleton className="h-3" style={{ width: `${80 + (i * 17) % 100}px` }} />
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
                {isPermissionError ? (
                    <>
                        <ShieldAlert className="size-10 text-destructive/60" />
                        <div>
                            <p className="text-sm font-medium text-foreground">Permission Denied</p>
                            <p className="mt-1 text-xs text-muted-foreground">You don't have permission to view this folder.</p>
                        </div>
                    </>
                ) : isNotFoundError ? (
                    <>
                        <FileQuestion className="size-10 text-muted-foreground/60" />
                        <div>
                            <p className="text-sm font-medium text-foreground">Path Not Found</p>
                            <p className="mt-1 text-xs text-muted-foreground">The path does not exist or has been moved.</p>
                        </div>
                    </>
                ) : (
                    <>
                        <AlertTriangle className="size-10 text-destructive/60" />
                        <div>
                            <p className="text-sm font-medium text-foreground">Unable to Read Directory</p>
                            <p className="mt-1 max-w-xs text-xs text-muted-foreground">{error}</p>
                        </div>
                    </>
                )}
            </div>
        );
    }

    if (!currentPath) {
        return (
            <div className="flex h-full items-center justify-center text-muted-foreground">
                <p className="text-sm">Select a folder to get started</p>
            </div>
        );
    }

    return (
        <div
            ref={containerRef}
            className="flex h-full flex-col overflow-hidden outline-none"
            tabIndex={0}
            onKeyDown={handleKeyDown}
            onContextMenu={(e) => handleContextMenu(e)}
        >
            {/* List view: column headers + virtualized rows */}
            {viewMode === "list" && (
                <>
                    <div className="flex h-7 items-center border-b border-border bg-muted/50 px-2 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                        <button onClick={() => setSortField("name")} className="flex flex-1 min-w-0 items-center hover:text-foreground">
                            Name
                            <SortIcon field="name" currentField={sortField} direction={sortDirection} />
                        </button>
                        <div className="relative flex items-center" style={{ width: 120 }}>
                            <button onClick={() => setSortField("extension")} className="flex w-full items-center hover:text-foreground">
                                Type
                                <SortIcon field="extension" currentField={sortField} direction={sortDirection} />
                            </button>
                        </div>
                        <div className="relative flex items-center" style={{ width: columnWidths.size }}>
                            <button onClick={() => setSortField("size")} className="flex w-full items-center justify-end hover:text-foreground">
                                Size
                                <SortIcon field="size" currentField={sortField} direction={sortDirection} />
                            </button>
                            <div className="absolute left-0 top-0 h-full w-1 cursor-col-resize hover:bg-primary/30" onMouseDown={(e) => handleColumnResizeStart("size", e)} />
                        </div>
                        <div className="relative flex items-center" style={{ width: columnWidths.modified }}>
                            <button onClick={() => setSortField("modified")} className="flex w-full items-center justify-end hover:text-foreground">
                                Modified
                                <SortIcon field="modified" currentField={sortField} direction={sortDirection} />
                            </button>
                            <div className="absolute left-0 top-0 h-full w-1 cursor-col-resize hover:bg-primary/30" onMouseDown={(e) => handleColumnResizeStart("modified", e)} />
                        </div>
                    </div>

                    <div
                        ref={parentRef}
                        className="flex-1 overflow-y-auto"
                        onDragOver={handleBackgroundDragOver}
                        onDrop={handleBackgroundDrop}
                        onContextMenu={(e) => {
                            if (e.target === e.currentTarget || (e.target as HTMLElement).closest("[data-file-row]") === null) {
                                handleContextMenu(e);
                            }
                        }}
                    >
                        {displayEntries.length === 0 ? (
                            <div className="flex h-32 flex-col items-center justify-center gap-2 text-muted-foreground">
                                <FolderOpen className="size-8 text-muted-foreground/40" />
                                <p className="text-sm">This folder is empty</p>
                            </div>
                        ) : (
                            <div
                                style={{ height: `${virtualizer.getTotalSize()}px`, width: "100%", position: "relative" }}
                            >
                                {virtualizer.getVirtualItems().map((virtualRow) => {
                                    const entry = displayEntries[virtualRow.index];
                                    const isRenaming = renamingPath === entry.path;
                                    const entryIsCut = isCut(entry);

                                    return (
                                        <div
                                            key={entry.path}
                                            data-file-row
                                            draggable
                                            onClick={(event) => handleClick(entry, virtualRow.index, event)}
                                            onDoubleClick={() => handleDoubleClick(entry)}
                                            onContextMenu={(e) => {
                                                e.stopPropagation();
                                                handleContextMenu(e, entry, virtualRow.index);
                                            }}
                                            onDragStart={(e) => handleDragStart(entry, e)}
                                            onDragOver={(e) => handleDragOver(entry, e)}
                                            onDragLeave={handleDragLeave}
                                            onDrop={(e) => handleDrop(entry, e)}
                                            onDragEnd={handleDragEnd}
                                            className={cn(
                                                "absolute left-0 top-0 flex w-full cursor-default items-center px-2 text-sm",
                                                isSelected(entry)
                                                    ? "bg-primary/10 text-foreground"
                                                    : "hover:bg-accent/50",
                                                focusedIndex === virtualRow.index && "ring-1 ring-inset ring-primary/30",
                                                entryIsCut && "opacity-50",
                                                dragOverTarget === entry.path && "ring-2 ring-inset ring-primary bg-primary/5",
                                            )}
                                            style={{
                                                height: `${virtualRow.size}px`,
                                                transform: `translateY(${virtualRow.start}px)`,
                                            }}
                                        >
                                            <div className="flex flex-1 min-w-0 items-center gap-2">
                                                {iconMap[getFileIcon(entry)] ?? iconMap.file}
                                                {isRenaming ? (
                                                    <div className="flex min-w-0 flex-1 flex-col">
                                                        <input
                                                            ref={renameInputRef}
                                                            type="text"
                                                            value={renameValue}
                                                            onChange={(e) => {
                                                                setRenameValue(e.target.value);
                                                                setRenameError(null);
                                                            }}
                                                            onKeyDown={(e) => {
                                                                e.stopPropagation();
                                                                if (e.key === "Enter") commitRename();
                                                                if (e.key === "Escape") {
                                                                    setRenamingPath(null);
                                                                    setRenameError(null);
                                                                }
                                                            }}
                                                            onBlur={commitRename}
                                                            className={cn(
                                                                "h-5 w-full rounded border px-1 text-sm outline-none",
                                                                renameError
                                                                    ? "border-destructive bg-destructive/5"
                                                                    : "border-primary bg-background",
                                                            )}
                                                        />
                                                        {renameError && (
                                                            <span className="text-[10px] text-destructive">{renameError}</span>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span className="truncate">{entry.name}</span>
                                                )}
                                            </div>
                                            <div className="truncate text-xs text-muted-foreground" style={{ width: 120 }}>
                                                {getFileType(entry)}
                                            </div>
                                            <div className="text-right text-xs text-muted-foreground" style={{ width: columnWidths.size }}>
                                                {entry.isDir ? "" : formatFileSize(entry.size)}
                                            </div>
                                            <div className="text-right text-xs text-muted-foreground" style={{ width: columnWidths.modified }}>
                                                {formatDate(entry.modified)}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </>
            )}

            {/* Grid view: virtualized thumbnail cards */}
            {viewMode === "grid" && (
                <div
                    ref={gridParentRef}
                    className="flex-1 overflow-y-auto"
                    onDragOver={handleBackgroundDragOver}
                    onDrop={handleBackgroundDrop}
                    onContextMenu={(e) => {
                        if (e.target === e.currentTarget || (e.target as HTMLElement).closest("[data-file-row]") === null) {
                            handleContextMenu(e);
                        }
                    }}
                >
                    {displayEntries.length === 0 ? (
                        <div className="flex h-32 flex-col items-center justify-center gap-2 text-muted-foreground">
                            <FolderOpen className="size-8 text-muted-foreground/40" />
                            <p className="text-sm">This folder is empty</p>
                        </div>
                    ) : (
                        <div
                            style={{
                                height: `${gridVirtualizer.getTotalSize() + 2 * GRID_PADDING}px`,
                                width: "100%",
                                position: "relative",
                            }}
                        >
                            {gridVirtualizer.getVirtualItems().map((virtualRow) => {
                                const startIndex = virtualRow.index * itemsPerRow;
                                const rowItems = displayEntries.slice(startIndex, startIndex + itemsPerRow);

                                return (
                                    <div
                                        key={virtualRow.index}
                                        className="absolute left-0 right-0 flex gap-2 px-3"
                                        style={{
                                            height: `${virtualRow.size}px`,
                                            transform: `translateY(${virtualRow.start + GRID_PADDING}px)`,
                                        }}
                                    >
                                        {rowItems.map((entry, colIndex) => {
                                            const entryIndex = startIndex + colIndex;
                                            const isRenaming = renamingPath === entry.path;
                                            const entryIsCut = isCut(entry);

                                            return (
                                                <div
                                                    key={entry.path}
                                                    data-file-row
                                                    draggable
                                                    onClick={(event) => handleClick(entry, entryIndex, event)}
                                                    onDoubleClick={() => handleDoubleClick(entry)}
                                                    onContextMenu={(e) => {
                                                        e.stopPropagation();
                                                        handleContextMenu(e, entry, entryIndex);
                                                    }}
                                                    onDragStart={(e) => handleDragStart(entry, e)}
                                                    onDragOver={(e) => handleDragOver(entry, e)}
                                                    onDragLeave={handleDragLeave}
                                                    onDrop={(e) => handleDrop(entry, e)}
                                                    onDragEnd={handleDragEnd}
                                                    className={cn(
                                                        "flex cursor-default flex-col items-center rounded-lg p-2",
                                                        isSelected(entry)
                                                            ? "bg-primary/10 text-foreground"
                                                            : "hover:bg-accent/50",
                                                        focusedIndex === entryIndex && "ring-1 ring-inset ring-primary/30",
                                                        entryIsCut && "opacity-50",
                                                        dragOverTarget === entry.path && "ring-2 ring-inset ring-primary bg-primary/5",
                                                    )}
                                                    style={{ width: `${GRID_ITEM_WIDTH}px` }}
                                                >
                                                    <GridItemThumbnail entry={entry} />
                                                    {isRenaming ? (
                                                        <div className="mt-1 w-full">
                                                            <input
                                                                ref={renameInputRef}
                                                                type="text"
                                                                value={renameValue}
                                                                onChange={(e) => {
                                                                    setRenameValue(e.target.value);
                                                                    setRenameError(null);
                                                                }}
                                                                onKeyDown={(e) => {
                                                                    e.stopPropagation();
                                                                    if (e.key === "Enter") commitRename();
                                                                    if (e.key === "Escape") {
                                                                        setRenamingPath(null);
                                                                        setRenameError(null);
                                                                    }
                                                                }}
                                                                onBlur={commitRename}
                                                                className={cn(
                                                                    "h-5 w-full rounded border px-1 text-xs outline-none",
                                                                    renameError
                                                                        ? "border-destructive bg-destructive/5"
                                                                        : "border-primary bg-background",
                                                                )}
                                                            />
                                                            {renameError && (
                                                                <span className="text-[10px] text-destructive">{renameError}</span>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <span className="mt-1 line-clamp-2 w-full text-center text-xs">
                                                            {entry.name}
                                                        </span>
                                                    )}
                                                    {!entry.isDir && (
                                                        <span className="text-[10px] text-muted-foreground">
                                                            {formatFileSize(entry.size)}
                                                        </span>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {/* Status bar */}
            <div className="flex h-6 items-center border-t border-border bg-muted/50 px-3 text-[10px] text-muted-foreground">
                <span>{displayEntries.length} items</span>
                {selectedFiles.length > 0 && (
                    <span className="ml-3">{selectedFiles.length} selected</span>
                )}
                {clipboard.hasItems && (
                    <span className="ml-3">
                        {clipboard.files.length} {clipboard.operation === "cut" ? "cut" : "copied"}
                    </span>
                )}
            </div>

            {/* Lightweight drag preview (hidden, used as drag image) */}
            <div
                ref={dragPreviewRef}
                className="fixed -left-[9999px] -top-[9999px] hidden items-center gap-2 rounded bg-popover px-3 py-1.5 text-sm font-medium text-foreground shadow-md"
                style={{ zIndex: -1 }}
            >
                <File className="size-4" />
            </div>

            {/* Context menu */}
            {contextMenu && (
                <ContextMenu
                    x={contextMenu.x}
                    y={contextMenu.y}
                    items={contextMenu.type === "file" ? getFileContextMenuItems() : getBackgroundContextMenuItems()}
                    onClose={() => setContextMenu(null)}
                />
            )}

            {/* Progress dialog */}
            {progressOp && (
                <ProgressDialog
                    operation={progressOp}
                    onClose={() => setProgressOp(null)}
                />
            )}

            {/* Conflict resolution dialog */}
            {pendingConflicts && (
                <ConflictDialog
                    conflicts={pendingConflicts.conflicts}
                    operation={pendingConflicts.operation}
                    onResolve={handleConflictResolved}
                    onCancel={() => setPendingConflicts(null)}
                />
            )}

            {/* Delete confirmation dialog */}
            {pendingDelete && (
                <DeleteConfirmDialog
                    files={pendingDelete}
                    onConfirm={confirmDelete}
                    onCancel={() => setPendingDelete(null)}
                />
            )}
        </div>
    );
}
