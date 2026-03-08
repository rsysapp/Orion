import { create } from "zustand";
import { readSubdirectories, getDirectorySize, getSetting, setSetting, type SubdirEntry } from "@/lib/tauri-commands";

const TREE_EXPANDED_KEY = "tree:expandedPaths";
const TRUNCATION_LIMIT = 100;

interface TreeState {
    expandedPaths: Set<string>;
    childrenCache: Map<string, SubdirEntry[]>;
    loadingPaths: Set<string>;
    /** Tracks paths where user clicked "Show more" to reveal all children */
    showAllPaths: Set<string>;
    /** Cached directory sizes (bytes) */
    sizeCache: Map<string, number>;
    /** Paths currently having their size calculated */
    sizeLoadingPaths: Set<string>;
    /** Cached results of getVisibleChildren to avoid re-slicing */
    visibleChildrenCache: Map<string, SubdirEntry[]>;

    initTree: () => Promise<void>;
    toggleExpand: (path: string) => Promise<void>;
    expandToPath: (targetPath: string, volumePaths: string[]) => Promise<void>;
    invalidateCache: (path: string) => void;
    collapseAll: () => void;
    getVisibleChildren: (path: string) => SubdirEntry[];
    showMore: (path: string) => void;
    hasMore: (path: string) => boolean;
    loadSize: (path: string) => void;
    loadSizesForChildren: (parentPath: string) => void;
}

/** Debounce timer for batching expand/collapse persistence. */
let persistTimer: ReturnType<typeof setTimeout> | null = null;

/** Persist expanded paths to the database (debounced, fire-and-forget). */
function persistExpandedPaths(paths: Set<string>) {
    if (persistTimer !== null) {
        clearTimeout(persistTimer);
    }
    persistTimer = setTimeout(() => {
        persistTimer = null;
        setSetting(TREE_EXPANDED_KEY, JSON.stringify([...paths])).catch((err) => {
            console.error("Failed to persist expanded paths:", err);
        });
    }, 500);
}

/**
 * Split a path into ancestor paths from root down.
 * e.g. "/Users/ucin/projects" => ["/", "/Users", "/Users/ucin", "/Users/ucin/projects"]
 * On Windows: "C:\\Users\\ucin" => ["C:\\", "C:\\Users", "C:\\Users\\ucin"]
 */
function getAncestorPaths(targetPath: string): string[] {
    const ancestors: string[] = [];

    // Handle Windows drive roots like "C:\\"
    if (/^[A-Z]:\\/i.test(targetPath)) {
        const root = targetPath.substring(0, 3); // "C:\\"
        ancestors.push(root);
        const rest = targetPath.substring(3);
        if (rest) {
            const parts = rest.split(/[\\/]/).filter(Boolean);
            let current = root;
            for (const part of parts) {
                current = current.endsWith("\\") ? current + part : current + "\\" + part;
                ancestors.push(current);
            }
        }
        return ancestors;
    }

    // Unix paths
    if (targetPath.startsWith("/")) {
        ancestors.push("/");
        const parts = targetPath.split("/").filter(Boolean);
        let current = "";
        for (const part of parts) {
            current = current + "/" + part;
            ancestors.push(current);
        }
        return ancestors;
    }

    return [targetPath];
}

/**
 * Find which volume path is the root for a given target path.
 * Returns the volume path that is a prefix of targetPath.
 */
function findVolumeRoot(targetPath: string, volumePaths: string[]): string | null {
    // Sort by length descending to match most specific volume first
    const sorted = [...volumePaths].sort((a, b) => b.length - a.length);
    for (const vol of sorted) {
        if (targetPath === vol || targetPath.startsWith(vol + "/") || targetPath.startsWith(vol + "\\")) {
            return vol;
        }
    }
    return null;
}

export const useTreeStore = create<TreeState>((set, get) => ({
    expandedPaths: new Set(),
    childrenCache: new Map(),
    loadingPaths: new Set(),
    showAllPaths: new Set(),
    sizeCache: new Map(),
    sizeLoadingPaths: new Set(),
    visibleChildrenCache: new Map(),

    initTree: async () => {
        try {
            const stored = await getSetting(TREE_EXPANDED_KEY);
            if (stored) {
                const parsed = JSON.parse(stored) as string[];
                set({ expandedPaths: new Set(parsed) });
            }
        } catch (err) {
            console.error("Failed to load tree state from database:", err);
        }
    },

    toggleExpand: async (path: string) => {
        const { expandedPaths, childrenCache, loadingPaths } = get();

        if (expandedPaths.has(path)) {
            // Collapse
            const next = new Set(expandedPaths);
            next.delete(path);
            set({ expandedPaths: next });
            persistExpandedPaths(next);
            return;
        }

        // Expand: load children if not cached
        if (!childrenCache.has(path)) {
            const nextLoading = new Set(loadingPaths);
            nextLoading.add(path);
            set({ loadingPaths: nextLoading });

            try {
                const children = await readSubdirectories(path);
                const { expandedPaths: current, childrenCache: cache, loadingPaths: loading, visibleChildrenCache: visCache } = get();
                const nextCache = new Map(cache);
                nextCache.set(path, children);
                const nextExpanded = new Set(current);
                nextExpanded.add(path);
                const nextLoadingDone = new Set(loading);
                nextLoadingDone.delete(path);
                const nextVisible = new Map(visCache);
                nextVisible.delete(path);
                set({
                    childrenCache: nextCache,
                    expandedPaths: nextExpanded,
                    loadingPaths: nextLoadingDone,
                    visibleChildrenCache: nextVisible,
                });
                persistExpandedPaths(nextExpanded);
                // Load sizes for children sequentially
                get().loadSizesForChildren(path);
            } catch (error) {
                console.error(`Failed to load subdirectories for ${path}:`, error);
                const nextLoading2 = new Set(get().loadingPaths);
                nextLoading2.delete(path);
                set({ loadingPaths: nextLoading2 });
            }
        } else {
            // Already cached, just expand
            const next = new Set(expandedPaths);
            next.add(path);
            set({ expandedPaths: next });
            persistExpandedPaths(next);
            // Load sizes for children sequentially
            get().loadSizesForChildren(path);
        }
    },

    expandToPath: async (targetPath: string, volumePaths: string[]) => {
        const volumeRoot = findVolumeRoot(targetPath, volumePaths);
        if (!volumeRoot) return;

        const ancestors = getAncestorPaths(targetPath);
        // Only expand ancestors that are at or below the volume root
        const relevantAncestors = ancestors.filter((a) => {
            return a === volumeRoot || a.startsWith(volumeRoot + "/") || a.startsWith(volumeRoot + "\\");
        });

        // Don't expand the target path itself, only its ancestors
        const toExpand = relevantAncestors.filter((a) => a !== targetPath);

        for (const ancestorPath of toExpand) {
            const { expandedPaths, childrenCache, loadingPaths } = get();

            if (expandedPaths.has(ancestorPath)) continue;
            if (loadingPaths.has(ancestorPath)) continue;

            // Load children if not cached
            if (!childrenCache.has(ancestorPath)) {
                const nextLoading = new Set(get().loadingPaths);
                nextLoading.add(ancestorPath);
                set({ loadingPaths: nextLoading });

                try {
                    const children = await readSubdirectories(ancestorPath);
                    const state = get();
                    const nextCache = new Map(state.childrenCache);
                    nextCache.set(ancestorPath, children);
                    const nextExpanded = new Set(state.expandedPaths);
                    nextExpanded.add(ancestorPath);
                    const nextLoadingDone = new Set(state.loadingPaths);
                    nextLoadingDone.delete(ancestorPath);
                    const nextVisible = new Map(state.visibleChildrenCache);
                    nextVisible.delete(ancestorPath);
                    set({
                        childrenCache: nextCache,
                        expandedPaths: nextExpanded,
                        loadingPaths: nextLoadingDone,
                        visibleChildrenCache: nextVisible,
                    });
                    persistExpandedPaths(nextExpanded);
                } catch (error) {
                    console.error(`Failed to expand ancestor ${ancestorPath}:`, error);
                    const nextLoading2 = new Set(get().loadingPaths);
                    nextLoading2.delete(ancestorPath);
                    set({ loadingPaths: nextLoading2 });
                    // Stop expanding further ancestors if one fails
                    return;
                }
            } else {
                // Already cached, just mark as expanded
                const nextExpanded = new Set(get().expandedPaths);
                nextExpanded.add(ancestorPath);
                set({ expandedPaths: nextExpanded });
                persistExpandedPaths(nextExpanded);
            }
        }
    },

    invalidateCache: (path: string) => {
        const nextCache = new Map(get().childrenCache);
        nextCache.delete(path);
        const nextVisible = new Map(get().visibleChildrenCache);
        nextVisible.delete(path);
        set({ childrenCache: nextCache, visibleChildrenCache: nextVisible });
    },

    collapseAll: () => {
        set({
            expandedPaths: new Set(),
            showAllPaths: new Set(),
            visibleChildrenCache: new Map(),
        });
        persistExpandedPaths(new Set());
    },

    getVisibleChildren: (path: string) => {
        const { childrenCache, showAllPaths, visibleChildrenCache } = get();
        const cached = visibleChildrenCache.get(path);
        if (cached) return cached;

        const children = childrenCache.get(path);
        if (!children) return [];

        const result = (showAllPaths.has(path) || children.length <= TRUNCATION_LIMIT)
            ? children
            : children.slice(0, TRUNCATION_LIMIT);

        // Cache the result — mutate in place to avoid triggering re-renders
        visibleChildrenCache.set(path, result);
        return result;
    },

    showMore: (path: string) => {
        const next = new Set(get().showAllPaths);
        next.add(path);
        const nextVisible = new Map(get().visibleChildrenCache);
        nextVisible.delete(path);
        set({ showAllPaths: next, visibleChildrenCache: nextVisible });
    },

    hasMore: (path: string) => {
        const { childrenCache, showAllPaths } = get();
        if (showAllPaths.has(path)) return false;
        const children = childrenCache.get(path);
        return !!children && children.length > TRUNCATION_LIMIT;
    },

    loadSize: (path: string) => {
        const { sizeCache, sizeLoadingPaths } = get();
        if (sizeCache.has(path) || sizeLoadingPaths.has(path)) return;

        const nextLoading = new Set(sizeLoadingPaths);
        nextLoading.add(path);
        set({ sizeLoadingPaths: nextLoading });

        getDirectorySize(path)
            .then((size) => {
                const state = get();
                const nextCache = new Map(state.sizeCache);
                nextCache.set(path, size);
                const nextDone = new Set(state.sizeLoadingPaths);
                nextDone.delete(path);
                set({ sizeCache: nextCache, sizeLoadingPaths: nextDone });
            })
            .catch(() => {
                const nextDone = new Set(get().sizeLoadingPaths);
                nextDone.delete(path);
                set({ sizeLoadingPaths: nextDone });
            });
    },

    loadSizesForChildren: (parentPath: string) => {
        const { childrenCache, sizeCache, sizeLoadingPaths } = get();
        const children = childrenCache.get(parentPath);
        if (!children) return;

        // Only load sizes for children that aren't cached or already loading
        const toLoad = children
            .filter((c) => !sizeCache.has(c.path) && !sizeLoadingPaths.has(c.path))
            .slice(0, 20); // Cap at 20 to avoid overload

        // Load sequentially to avoid CPU/disk flooding
        const loadNext = async (index: number) => {
            if (index >= toLoad.length) return;
            const child = toLoad[index];
            try {
                const size = await getDirectorySize(child.path);
                const state = get();
                const nextCache = new Map(state.sizeCache);
                nextCache.set(child.path, size);
                set({ sizeCache: nextCache });
            } catch {
                // Skip failed entries
            }
            loadNext(index + 1);
        };

        loadNext(0);
    },
}));
