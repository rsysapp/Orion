import { useEffect, useRef } from "react";
import { listen } from "@tauri-apps/api/event";
import { watchDirectory, unwatchDirectory } from "@/lib/tauri-commands";

interface DirectoryChangedEvent {
    path: string;
}

/**
 * Watches a directory for filesystem changes and calls `onChanged` when
 * files are added, removed, or modified externally.
 *
 * Automatically starts/stops watching when `path` changes and cleans up
 * on unmount.
 */
export function useFileWatcher(path: string, onChanged: () => void) {
    // Use a ref so the listener closure always sees the latest callback
    // without re-subscribing on every render.
    const onChangedRef = useRef(onChanged);
    onChangedRef.current = onChanged;

    // Debounce timer ref — prevents rapid-fire reloads when the OS
    // emits multiple events for a single operation.
    const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        if (!path) return;

        let cancelled = false;

        // Start the Rust-side watcher for this directory.
        watchDirectory(path).catch((err) => {
            if (!cancelled) {
                console.warn("Failed to start file watcher:", err);
            }
        });

        // Listen for change events emitted by the Rust watcher.
        const unlistenPromise = listen<DirectoryChangedEvent>(
            "directory-changed",
            (event) => {
                // Only react to events for the directory we're watching.
                if (event.payload.path === path) {
                    // Debounce: clear any pending reload and schedule a new
                    // one 200ms out so rapid bursts collapse into one call.
                    if (debounceTimerRef.current !== null) {
                        clearTimeout(debounceTimerRef.current);
                    }
                    debounceTimerRef.current = setTimeout(() => {
                        debounceTimerRef.current = null;
                        onChangedRef.current();
                    }, 200);
                }
            },
        );

        return () => {
            cancelled = true;
            // Clear any pending debounced reload.
            if (debounceTimerRef.current !== null) {
                clearTimeout(debounceTimerRef.current);
                debounceTimerRef.current = null;
            }
            // Stop the Rust-side watcher.
            unwatchDirectory(path).catch(() => {
                // Best-effort cleanup — ignore errors during teardown.
            });
            // Remove the frontend event listener.
            unlistenPromise.then((unlisten) => unlisten());
        };
    }, [path]);
}
