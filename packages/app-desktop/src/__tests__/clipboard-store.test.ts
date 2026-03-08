import { describe, it, expect, beforeEach } from "vitest";
import { useClipboardStore } from "@/stores/clipboard-store";
import type { FileEntry } from "@/lib/tauri-commands";

function makeEntry(name: string): FileEntry {
    return {
        name,
        path: `/${name}`,
        isDir: false,
        size: 100,
        modified: 1000,
        extension: name.split(".").pop() ?? null,
        isHidden: false,
        isSymlink: false,
    };
}

describe("clipboard-store", () => {
    beforeEach(() => {
        useClipboardStore.setState({
            files: [],
            operation: null,
            hasItems: false,
        });
    });

    it("should start empty", () => {
        const state = useClipboardStore.getState();
        expect(state.files).toEqual([]);
        expect(state.operation).toBeNull();
        expect(state.hasItems).toBe(false);
    });

    it("should copy files", () => {
        const files = [makeEntry("a.txt"), makeEntry("b.txt")];
        useClipboardStore.getState().copy(files);

        const state = useClipboardStore.getState();
        expect(state.files).toEqual(files);
        expect(state.operation).toBe("copy");
        expect(state.hasItems).toBe(true);
    });

    it("should cut files", () => {
        const files = [makeEntry("a.txt")];
        useClipboardStore.getState().cut(files);

        const state = useClipboardStore.getState();
        expect(state.files).toEqual(files);
        expect(state.operation).toBe("cut");
        expect(state.hasItems).toBe(true);
    });

    it("should replace previous clipboard contents", () => {
        useClipboardStore.getState().copy([makeEntry("a.txt")]);
        useClipboardStore.getState().cut([makeEntry("b.txt")]);

        const state = useClipboardStore.getState();
        expect(state.files).toHaveLength(1);
        expect(state.files[0].name).toBe("b.txt");
        expect(state.operation).toBe("cut");
    });

    it("should clear clipboard", () => {
        useClipboardStore.getState().copy([makeEntry("a.txt")]);
        useClipboardStore.getState().clear();

        const state = useClipboardStore.getState();
        expect(state.files).toEqual([]);
        expect(state.operation).toBeNull();
        expect(state.hasItems).toBe(false);
    });
});
