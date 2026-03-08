import { create } from "zustand";
import type { FileEntry } from "@/lib/tauri-commands";

function buildSelectedPaths(files: FileEntry[]): Set<string> {
    return new Set(files.map((f) => f.path));
}

interface SelectionState {
    selectedFiles: FileEntry[];
    selectedPaths: Set<string>;
    lastSelectedIndex: number | null;
    select: (file: FileEntry) => void;
    selectMultiple: (files: FileEntry[]) => void;
    toggleSelect: (file: FileEntry) => void;
    selectRange: (files: FileEntry[], fromIndex: number, toIndex: number) => void;
    selectAll: (files: FileEntry[]) => void;
    clearSelection: () => void;
    setLastSelectedIndex: (index: number | null) => void;
}

export const useSelectionStore = create<SelectionState>((set) => ({
    selectedFiles: [],
    selectedPaths: new Set(),
    lastSelectedIndex: null,

    select: (file) =>
        set({
            selectedFiles: [file],
            selectedPaths: new Set([file.path]),
            lastSelectedIndex: null,
        }),

    selectMultiple: (files) =>
        set({
            selectedFiles: files,
            selectedPaths: buildSelectedPaths(files),
        }),

    toggleSelect: (file) =>
        set((state) => {
            if (state.selectedPaths.has(file.path)) {
                const newFiles = state.selectedFiles.filter(
                    (f) => f.path !== file.path,
                );
                return {
                    selectedFiles: newFiles,
                    selectedPaths: buildSelectedPaths(newFiles),
                };
            }
            const newFiles = [...state.selectedFiles, file];
            return {
                selectedFiles: newFiles,
                selectedPaths: buildSelectedPaths(newFiles),
            };
        }),

    selectRange: (files, fromIndex, toIndex) => {
        const start = Math.min(fromIndex, toIndex);
        const end = Math.max(fromIndex, toIndex);
        const sliced = files.slice(start, end + 1);
        set({
            selectedFiles: sliced,
            selectedPaths: buildSelectedPaths(sliced),
        });
    },

    selectAll: (files) =>
        set({
            selectedFiles: files,
            selectedPaths: buildSelectedPaths(files),
        }),

    clearSelection: () =>
        set({
            selectedFiles: [],
            selectedPaths: new Set(),
            lastSelectedIndex: null,
        }),

    setLastSelectedIndex: (index) => set({ lastSelectedIndex: index }),
}));
