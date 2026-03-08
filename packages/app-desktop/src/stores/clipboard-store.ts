import { create } from "zustand";
import type { FileEntry } from "@/lib/tauri-commands";

type ClipboardOperation = "copy" | "cut" | null;

interface ClipboardState {
    files: FileEntry[];
    operation: ClipboardOperation;
    copy: (files: FileEntry[]) => void;
    cut: (files: FileEntry[]) => void;
    clear: () => void;
    hasItems: boolean;
}

export const useClipboardStore = create<ClipboardState>((set) => ({
    files: [],
    operation: null,
    hasItems: false,

    copy: (files) => set({ files, operation: "copy", hasItems: true }),

    cut: (files) => set({ files, operation: "cut", hasItems: true }),

    clear: () => set({ files: [], operation: null, hasItems: false }),
}));
