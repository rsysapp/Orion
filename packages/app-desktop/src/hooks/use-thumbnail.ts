import { useEffect, useState, useRef } from "react";
import { getThumbnail } from "@/lib/tauri-commands";

const MAX_CACHE_SIZE = 500;
const MAX_CONCURRENT = 3;

// Module-level concurrency limiter — prevents flooding the Rust backend
// with too many simultaneous thumbnail requests.
let activeRequests = 0;
const pendingQueue: Array<() => void> = [];

function enqueueRequest(fn: () => Promise<void>): void {
    if (activeRequests < MAX_CONCURRENT) {
        activeRequests++;
        fn().finally(() => {
            activeRequests--;
            const next = pendingQueue.shift();
            if (next) {
                activeRequests++;
                next();
            }
        });
    } else {
        pendingQueue.push(() => fn().finally(() => {
            activeRequests--;
            const next = pendingQueue.shift();
            if (next) {
                activeRequests++;
                next();
            }
        }));
    }
}

// Module-level LRU cache shared across all hook instances.
// Uses a Map which preserves insertion order -- we delete and re-insert
// on access to keep recently used entries at the end.
const thumbnailCache = new Map<string, string>();

function cacheGet(key: string): string | undefined {
    const value = thumbnailCache.get(key);
    if (value !== undefined) {
        // Move to end (most recently used)
        thumbnailCache.delete(key);
        thumbnailCache.set(key, value);
    }
    return value;
}

function cacheSet(key: string, value: string) {
    // Evict oldest entries if at capacity
    if (thumbnailCache.size >= MAX_CACHE_SIZE) {
        const firstKey = thumbnailCache.keys().next().value;
        if (firstKey !== undefined) {
            thumbnailCache.delete(firstKey);
        }
    }
    thumbnailCache.set(key, value);
}

/**
 * Fetches and caches a thumbnail for an image file.
 *
 * Returns `null` immediately for non-image files (determined by `isImage`).
 * Uses an in-memory LRU cache so repeated renders don't re-invoke Tauri.
 */
export function useThumbnail(
    path: string,
    isImage: boolean,
    size: number = 128,
): { thumbnailUrl: string | null; isLoading: boolean } {
    const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(() => {
        if (!isImage) return null;
        const cached = cacheGet(path);
        return cached ? `data:image/jpeg;base64,${cached}` : null;
    });
    const [isLoading, setIsLoading] = useState(() => isImage && !cacheGet(path));

    // Track the current path to avoid stale async updates
    const currentPathRef = useRef(path);
    currentPathRef.current = path;

    useEffect(() => {
        if (!isImage) {
            setThumbnailUrl(null);
            setIsLoading(false);
            return;
        }

        const cached = cacheGet(path);
        if (cached) {
            setThumbnailUrl(`data:image/jpeg;base64,${cached}`);
            setIsLoading(false);
            return;
        }

        let cancelled = false;
        setIsLoading(true);

        enqueueRequest(async () => {
            try {
                const base64 = await getThumbnail(path, size);
                if (cancelled || currentPathRef.current !== path) return;
                cacheSet(path, base64);
                setThumbnailUrl(`data:image/jpeg;base64,${base64}`);
            } catch {
                // Silently fall back to icon -- the file may have been
                // deleted or isn't actually a readable image.
                if (!cancelled && currentPathRef.current === path) {
                    setThumbnailUrl(null);
                }
            } finally {
                if (!cancelled && currentPathRef.current === path) {
                    setIsLoading(false);
                }
            }
        });

        return () => {
            cancelled = true;
        };
    }, [path, isImage, size]);

    return { thumbnailUrl, isLoading };
}
