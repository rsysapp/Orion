import { useEffect, useCallback, useRef } from "react";
import { ChevronDown, ChevronRight, FolderTree } from "lucide-react";
import { useNavigationStore } from "@/stores/navigation-store";
import { usePreferencesStore } from "@/stores/preferences-store";
import { useTreeStore } from "@/stores/tree-store";
import { type Volume } from "@/lib/tauri-commands";
import { TreeNode } from "./tree-node";

interface TreeSectionProps {
    volumes: Volume[];
}

export function TreeSection({ volumes }: TreeSectionProps) {
    const { toggleSection, isSectionCollapsed } = usePreferencesStore();
    const currentPath = useNavigationStore((s) => s.currentPath);
    const expandToPath = useTreeStore((s) => s.expandToPath);
    const isCollapsed = isSectionCollapsed("tree");

    const volumePaths = volumes.map((v) => v.path);
    const volumePathsRef = useRef(volumePaths);
    volumePathsRef.current = volumePaths;

    // Auto-sync: expand ancestors when currentPath changes
    const expandToCurrentPath = useCallback(
        (path: string) => {
            if (!path) return;
            expandToPath(path, volumePathsRef.current);
        },
        [expandToPath],
    );

    useEffect(() => {
        expandToCurrentPath(currentPath);
    }, [currentPath, expandToCurrentPath]);

    if (volumes.length === 0) return null;

    return (
        <div className="px-3 py-2">
            <button
                onClick={() => toggleSection("tree")}
                className="mb-1 flex w-full items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground"
            >
                {isCollapsed ? (
                    <ChevronRight className="size-3" />
                ) : (
                    <ChevronDown className="size-3" />
                )}
                <FolderTree className="size-3" />
                Tree
            </button>
            {!isCollapsed && (
                <ul className="space-y-0">
                    {volumes.map((volume) => (
                        <TreeNode
                            key={volume.path}
                            entry={{
                                name: volume.name || volume.path,
                                path: volume.path,
                                isHidden: false,
                                isSymlink: false,
                            }}
                            depth={0}
                        />
                    ))}
                </ul>
            )}
        </div>
    );
}
