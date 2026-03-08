import { memo, useMemo } from "react";
import { Folder, ChevronRight, ChevronDown, Loader2 } from "lucide-react";
import { useNavigationStore } from "@/stores/navigation-store";
import { usePreferencesStore } from "@/stores/preferences-store";
import { useTreeStore } from "@/stores/tree-store";
import { cn, formatFileSize } from "@/lib/utils";
import type { SubdirEntry } from "@/lib/tauri-commands";

interface TreeNodeProps {
    entry: SubdirEntry;
    depth: number;
}

export const TreeNode = memo(function TreeNode({ entry, depth }: TreeNodeProps) {
    const { currentPath, navigate } = useNavigationStore();
    const showHiddenFiles = usePreferencesStore((s) => s.showHiddenFiles);
    const expandedPaths = useTreeStore((s) => s.expandedPaths);
    const loadingPaths = useTreeStore((s) => s.loadingPaths);
    const toggleExpand = useTreeStore((s) => s.toggleExpand);
    const getVisibleChildren = useTreeStore((s) => s.getVisibleChildren);
    const hasMore = useTreeStore((s) => s.hasMore);
    const showMore = useTreeStore((s) => s.showMore);
    const sizeCache = useTreeStore((s) => s.sizeCache);
    const sizeLoadingPaths = useTreeStore((s) => s.sizeLoadingPaths);

    // Filter hidden entries unless showHiddenFiles is enabled
    if (entry.isHidden && !showHiddenFiles) {
        return null;
    }

    const isExpanded = expandedPaths.has(entry.path);
    const isLoading = loadingPaths.has(entry.path);
    const isActive = currentPath === entry.path;
    const visibleChildren = isExpanded ? getVisibleChildren(entry.path) : [];
    const showMoreButton = isExpanded && hasMore(entry.path);

    const size = sizeCache.get(entry.path);
    const isSizeLoading = sizeLoadingPaths.has(entry.path);

    const handleChevronClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        toggleExpand(entry.path);
    };

    const handleNameClick = () => {
        navigate(entry.path);
    };

    // Filter children based on showHiddenFiles preference
    const filteredChildren = useMemo(
        () => showHiddenFiles ? visibleChildren : visibleChildren.filter((child) => !child.isHidden),
        [showHiddenFiles, visibleChildren],
    );

    return (
        <li>
            <div
                className={cn(
                    "flex items-center gap-0.5 rounded-md py-0.5 pr-2 text-sm cursor-pointer group",
                    isActive
                        ? "bg-accent text-accent-foreground font-medium"
                        : "hover:bg-accent/50",
                )}
                style={{ paddingLeft: `${12 + depth * 16}px` }}
            >
                {/* Chevron button */}
                <button
                    onClick={handleChevronClick}
                    className="flex size-4 shrink-0 items-center justify-center rounded-sm hover:bg-accent"
                    aria-label={isExpanded ? "Collapse" : "Expand"}
                >
                    {isLoading ? (
                        <Loader2 className="size-3 animate-spin text-muted-foreground" />
                    ) : isExpanded ? (
                        <ChevronDown className="size-3" />
                    ) : (
                        <ChevronRight className="size-3" />
                    )}
                </button>

                {/* Folder icon + name (clicking navigates) */}
                <button
                    onClick={handleNameClick}
                    className="flex min-w-0 flex-1 items-center gap-1.5 truncate"
                >
                    <Folder className="size-4 shrink-0 text-muted-foreground" />
                    <span className="truncate">{entry.name}</span>
                </button>

                {/* Folder size */}
                <span className="shrink-0 text-[10px] text-muted-foreground tabular-nums">
                    {isSizeLoading ? "" : size !== undefined ? formatFileSize(size) : ""}
                </span>
            </div>

            {/* Children */}
            {isExpanded && (
                <ul>
                    {filteredChildren.length === 0 && !isLoading && (
                        <li
                            className="py-0.5 text-xs text-muted-foreground italic"
                            style={{ paddingLeft: `${12 + (depth + 1) * 16 + 20}px` }}
                        >
                            No subdirectories
                        </li>
                    )}
                    {filteredChildren.map((child) => (
                        <TreeNode key={child.path} entry={child} depth={depth + 1} />
                    ))}
                    {showMoreButton && (
                        <li
                            style={{ paddingLeft: `${12 + (depth + 1) * 16 + 20}px` }}
                        >
                            <button
                                onClick={() => showMore(entry.path)}
                                className="py-0.5 text-xs text-primary hover:underline"
                            >
                                Show more...
                            </button>
                        </li>
                    )}
                </ul>
            )}
        </li>
    );
});
