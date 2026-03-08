import { describe, it, expect, beforeEach } from "vitest";
import { useSelectionStore } from "@/stores/selection-store";
import type { FileEntry } from "@/lib/tauri-commands";

function makeEntry(name: string, isDir = false): FileEntry {
    return {
        name,
        path: `/${name}`,
        isDir,
        size: 100,
        modified: 1000,
        extension: isDir ? null : name.split(".").pop() ?? null,
        isHidden: false,
        isSymlink: false,
    };
}

describe("selection-store", () => {
    beforeEach(() => {
        useSelectionStore.setState({
            selectedFiles: [],
            lastSelectedIndex: null,
        });
    });

    it("should start with empty selection", () => {
        const state = useSelectionStore.getState();
        expect(state.selectedFiles).toEqual([]);
        expect(state.lastSelectedIndex).toBeNull();
    });

    it("should select a single file", () => {
        const file = makeEntry("test.txt");
        useSelectionStore.getState().select(file);

        const state = useSelectionStore.getState();
        expect(state.selectedFiles).toEqual([file]);
    });

    it("should replace selection when selecting a new file", () => {
        const file1 = makeEntry("a.txt");
        const file2 = makeEntry("b.txt");
        useSelectionStore.getState().select(file1);
        useSelectionStore.getState().select(file2);

        const state = useSelectionStore.getState();
        expect(state.selectedFiles).toEqual([file2]);
    });

    it("should toggle selection on", () => {
        const file = makeEntry("test.txt");
        useSelectionStore.getState().toggleSelect(file);

        expect(useSelectionStore.getState().selectedFiles).toEqual([file]);
    });

    it("should toggle selection off", () => {
        const file = makeEntry("test.txt");
        useSelectionStore.getState().select(file);
        useSelectionStore.getState().toggleSelect(file);

        expect(useSelectionStore.getState().selectedFiles).toEqual([]);
    });

    it("should select a range", () => {
        const files = [
            makeEntry("a.txt"),
            makeEntry("b.txt"),
            makeEntry("c.txt"),
            makeEntry("d.txt"),
        ];
        useSelectionStore.getState().selectRange(files, 1, 3);

        const state = useSelectionStore.getState();
        expect(state.selectedFiles).toEqual([files[1], files[2], files[3]]);
    });

    it("should select range in reverse order", () => {
        const files = [
            makeEntry("a.txt"),
            makeEntry("b.txt"),
            makeEntry("c.txt"),
        ];
        useSelectionStore.getState().selectRange(files, 2, 0);

        const state = useSelectionStore.getState();
        expect(state.selectedFiles).toEqual(files);
    });

    it("should select all files", () => {
        const files = [makeEntry("a.txt"), makeEntry("b.txt")];
        useSelectionStore.getState().selectAll(files);

        expect(useSelectionStore.getState().selectedFiles).toEqual(files);
    });

    it("should clear selection", () => {
        useSelectionStore.getState().select(makeEntry("test.txt"));
        useSelectionStore.getState().clearSelection();

        const state = useSelectionStore.getState();
        expect(state.selectedFiles).toEqual([]);
        expect(state.lastSelectedIndex).toBeNull();
    });

    it("should track lastSelectedIndex", () => {
        useSelectionStore.getState().setLastSelectedIndex(5);
        expect(useSelectionStore.getState().lastSelectedIndex).toBe(5);

        useSelectionStore.getState().setLastSelectedIndex(null);
        expect(useSelectionStore.getState().lastSelectedIndex).toBeNull();
    });
});
