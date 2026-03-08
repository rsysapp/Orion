import { describe, it, expect, beforeEach } from "vitest";
import { usePreferencesStore } from "@/stores/preferences-store";

describe("preferences-store", () => {
    beforeEach(() => {
        localStorage.clear();
        usePreferencesStore.setState({
            viewMode: "list",
            sortField: "name",
            sortDirection: "asc",
            showHiddenFiles: false,
            showPreviewPanel: false,
            sidebarWidth: 240,
            collapsedSections: {},
            columnWidths: { name: 0, size: 80, modified: 160 },
            lastPath: "",
        });
    });

    it("should have correct default values", () => {
        const state = usePreferencesStore.getState();
        expect(state.viewMode).toBe("list");
        expect(state.sortField).toBe("name");
        expect(state.sortDirection).toBe("asc");
        expect(state.showHiddenFiles).toBe(false);
        expect(state.showPreviewPanel).toBe(false);
        expect(state.sidebarWidth).toBe(240);
    });

    it("should set view mode", () => {
        usePreferencesStore.getState().setViewMode("grid");
        expect(usePreferencesStore.getState().viewMode).toBe("grid");
    });

    it("should toggle sort direction when setting same sort field", () => {
        // Default is name/asc
        usePreferencesStore.getState().setSortField("name");
        expect(usePreferencesStore.getState().sortDirection).toBe("desc");

        usePreferencesStore.getState().setSortField("name");
        expect(usePreferencesStore.getState().sortDirection).toBe("asc");
    });

    it("should reset sort direction when changing sort field", () => {
        usePreferencesStore.getState().setSortField("name"); // toggles to desc
        expect(usePreferencesStore.getState().sortDirection).toBe("desc");

        usePreferencesStore.getState().setSortField("size"); // new field, resets to asc
        expect(usePreferencesStore.getState().sortField).toBe("size");
        expect(usePreferencesStore.getState().sortDirection).toBe("asc");
    });

    it("should toggle sort direction directly", () => {
        expect(usePreferencesStore.getState().sortDirection).toBe("asc");
        usePreferencesStore.getState().toggleSortDirection();
        expect(usePreferencesStore.getState().sortDirection).toBe("desc");
        usePreferencesStore.getState().toggleSortDirection();
        expect(usePreferencesStore.getState().sortDirection).toBe("asc");
    });

    it("should toggle hidden files", () => {
        expect(usePreferencesStore.getState().showHiddenFiles).toBe(false);
        usePreferencesStore.getState().toggleHiddenFiles();
        expect(usePreferencesStore.getState().showHiddenFiles).toBe(true);
        usePreferencesStore.getState().toggleHiddenFiles();
        expect(usePreferencesStore.getState().showHiddenFiles).toBe(false);
    });

    it("should toggle preview panel", () => {
        expect(usePreferencesStore.getState().showPreviewPanel).toBe(false);
        usePreferencesStore.getState().togglePreviewPanel();
        expect(usePreferencesStore.getState().showPreviewPanel).toBe(true);
    });

    it("should set sidebar width", () => {
        usePreferencesStore.getState().setSidebarWidth(300);
        expect(usePreferencesStore.getState().sidebarWidth).toBe(300);
    });

    it("should toggle sections", () => {
        expect(usePreferencesStore.getState().isSectionCollapsed("favorites")).toBe(false);
        usePreferencesStore.getState().toggleSection("favorites");
        expect(usePreferencesStore.getState().isSectionCollapsed("favorites")).toBe(true);
        usePreferencesStore.getState().toggleSection("favorites");
        expect(usePreferencesStore.getState().isSectionCollapsed("favorites")).toBe(false);
    });

    it("should set column width", () => {
        usePreferencesStore.getState().setColumnWidth("size", 120);
        expect(usePreferencesStore.getState().columnWidths.size).toBe(120);
        // Other columns should remain unchanged
        expect(usePreferencesStore.getState().columnWidths.modified).toBe(160);
    });

    it("should set last path", () => {
        usePreferencesStore.getState().setLastPath("/home/user");
        expect(usePreferencesStore.getState().lastPath).toBe("/home/user");
    });

    it("should persist state to localStorage", () => {
        usePreferencesStore.getState().setViewMode("grid");

        const stored = JSON.parse(localStorage.getItem("orion-preferences") || "{}");
        expect(stored.viewMode).toBe("grid");
    });
});
