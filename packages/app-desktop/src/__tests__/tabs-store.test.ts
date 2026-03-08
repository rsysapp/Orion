import { describe, it, expect, beforeEach } from "vitest";
import { useTabsStore } from "@/stores/tabs-store";

describe("tabs-store", () => {
    beforeEach(() => {
        useTabsStore.setState({
            tabs: [],
            activeTabId: null,
        });
    });

    it("should start with no tabs", () => {
        const state = useTabsStore.getState();
        expect(state.tabs).toEqual([]);
        expect(state.activeTabId).toBeNull();
    });

    it("should add a tab and make it active", () => {
        useTabsStore.getState().addTab("/home");
        const state = useTabsStore.getState();

        expect(state.tabs).toHaveLength(1);
        expect(state.tabs[0].path).toBe("/home");
        expect(state.tabs[0].label).toBe("home");
        expect(state.activeTabId).toBe(state.tabs[0].id);
    });

    it("should add multiple tabs", () => {
        useTabsStore.getState().addTab("/home");
        useTabsStore.getState().addTab("/tmp");

        const state = useTabsStore.getState();
        expect(state.tabs).toHaveLength(2);
        // Last-added tab should be active.
        expect(state.activeTabId).toBe(state.tabs[1].id);
    });

    it("should remove a tab", () => {
        useTabsStore.getState().addTab("/home");
        useTabsStore.getState().addTab("/tmp");
        const tabToRemove = useTabsStore.getState().tabs[0].id;

        useTabsStore.getState().removeTab(tabToRemove);
        const state = useTabsStore.getState();
        expect(state.tabs).toHaveLength(1);
        expect(state.tabs[0].path).toBe("/tmp");
    });

    it("should activate next tab when closing the active tab", () => {
        useTabsStore.getState().addTab("/a");
        useTabsStore.getState().addTab("/b");
        useTabsStore.getState().addTab("/c");

        // Active is /c (last added). Close it.
        const activeId = useTabsStore.getState().activeTabId!;
        useTabsStore.getState().removeTab(activeId);

        const state = useTabsStore.getState();
        expect(state.tabs).toHaveLength(2);
        // Should activate the tab that was at the same index (or last if past end).
        expect(state.activeTabId).toBe(state.tabs[1].id);
    });

    it("should activate previous tab when closing last tab in list", () => {
        useTabsStore.getState().addTab("/a");
        useTabsStore.getState().addTab("/b");

        // Activate /b (already active as last-added), then close it.
        const activeId = useTabsStore.getState().activeTabId!;
        useTabsStore.getState().removeTab(activeId);

        const state = useTabsStore.getState();
        expect(state.tabs).toHaveLength(1);
        expect(state.activeTabId).toBe(state.tabs[0].id);
    });

    it("should set activeTabId to null when all tabs are closed", () => {
        useTabsStore.getState().addTab("/a");
        const tabId = useTabsStore.getState().tabs[0].id;
        useTabsStore.getState().removeTab(tabId);

        const state = useTabsStore.getState();
        expect(state.tabs).toEqual([]);
        expect(state.activeTabId).toBeNull();
    });

    it("should switch active tab", () => {
        useTabsStore.getState().addTab("/a");
        useTabsStore.getState().addTab("/b");
        const firstTabId = useTabsStore.getState().tabs[0].id;

        useTabsStore.getState().setActiveTab(firstTabId);
        expect(useTabsStore.getState().activeTabId).toBe(firstTabId);
    });

    it("should update a tab path and label", () => {
        useTabsStore.getState().addTab("/home");
        const tabId = useTabsStore.getState().tabs[0].id;

        useTabsStore.getState().updateTabPath(tabId, "/home/documents");
        const tab = useTabsStore.getState().tabs[0];
        expect(tab.path).toBe("/home/documents");
        expect(tab.label).toBe("documents");
    });

    it("should derive correct label for root path", () => {
        useTabsStore.getState().addTab("/");
        expect(useTabsStore.getState().tabs[0].label).toBe("/");
    });

    it("should not affect other tabs when removing one", () => {
        useTabsStore.getState().addTab("/a");
        useTabsStore.getState().addTab("/b");
        useTabsStore.getState().addTab("/c");

        // Set /a as active, close /b.
        const [tabA, tabB] = useTabsStore.getState().tabs;
        useTabsStore.getState().setActiveTab(tabA.id);
        useTabsStore.getState().removeTab(tabB.id);

        const state = useTabsStore.getState();
        expect(state.tabs).toHaveLength(2);
        // Active should remain /a since we didn't close the active tab.
        expect(state.activeTabId).toBe(tabA.id);
    });
});
