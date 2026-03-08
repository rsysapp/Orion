import { describe, it, expect, beforeEach } from "vitest";
import { useNavigationStore } from "@/stores/navigation-store";

describe("navigation-store", () => {
    beforeEach(() => {
        // Reset store to initial state between tests.
        useNavigationStore.setState({
            currentPath: "",
            history: [],
            historyIndex: -1,
            canGoBack: false,
            canGoForward: false,
            navigationVersion: 0,
        });
    });

    it("should start with empty state", () => {
        const state = useNavigationStore.getState();
        expect(state.currentPath).toBe("");
        expect(state.history).toEqual([]);
        expect(state.historyIndex).toBe(-1);
        expect(state.canGoBack).toBe(false);
        expect(state.canGoForward).toBe(false);
    });

    it("should navigate to a path", () => {
        useNavigationStore.getState().navigate("/home");
        const state = useNavigationStore.getState();
        expect(state.currentPath).toBe("/home");
        expect(state.history).toEqual(["/home"]);
        expect(state.historyIndex).toBe(0);
        expect(state.canGoBack).toBe(false);
        expect(state.canGoForward).toBe(false);
    });

    it("should build history on successive navigations", () => {
        const { navigate } = useNavigationStore.getState();
        navigate("/home");
        navigate("/home/documents");
        navigate("/home/downloads");

        const state = useNavigationStore.getState();
        expect(state.currentPath).toBe("/home/downloads");
        expect(state.history).toEqual(["/home", "/home/documents", "/home/downloads"]);
        expect(state.historyIndex).toBe(2);
        expect(state.canGoBack).toBe(true);
        expect(state.canGoForward).toBe(false);
    });

    it("should go back in history", () => {
        const { navigate } = useNavigationStore.getState();
        navigate("/a");
        navigate("/b");
        navigate("/c");

        useNavigationStore.getState().goBack();
        const state = useNavigationStore.getState();
        expect(state.currentPath).toBe("/b");
        expect(state.historyIndex).toBe(1);
        expect(state.canGoBack).toBe(true);
        expect(state.canGoForward).toBe(true);
    });

    it("should go forward in history", () => {
        const { navigate } = useNavigationStore.getState();
        navigate("/a");
        navigate("/b");
        useNavigationStore.getState().goBack();

        useNavigationStore.getState().goForward();
        const state = useNavigationStore.getState();
        expect(state.currentPath).toBe("/b");
        expect(state.historyIndex).toBe(1);
        expect(state.canGoBack).toBe(true);
        expect(state.canGoForward).toBe(false);
    });

    it("should not go back past the beginning", () => {
        useNavigationStore.getState().navigate("/a");
        useNavigationStore.getState().goBack();

        const state = useNavigationStore.getState();
        expect(state.currentPath).toBe("/a");
        expect(state.historyIndex).toBe(0);
    });

    it("should not go forward past the end", () => {
        useNavigationStore.getState().navigate("/a");
        useNavigationStore.getState().goForward();

        const state = useNavigationStore.getState();
        expect(state.currentPath).toBe("/a");
        expect(state.historyIndex).toBe(0);
    });

    it("should truncate forward history when navigating from a back position", () => {
        const { navigate } = useNavigationStore.getState();
        navigate("/a");
        navigate("/b");
        navigate("/c");
        useNavigationStore.getState().goBack(); // at /b
        useNavigationStore.getState().goBack(); // at /a

        useNavigationStore.getState().navigate("/d");
        const state = useNavigationStore.getState();
        expect(state.history).toEqual(["/a", "/d"]);
        expect(state.currentPath).toBe("/d");
        expect(state.canGoForward).toBe(false);
    });

    it("should go up to parent directory", () => {
        useNavigationStore.getState().navigate("/home/user/documents");
        useNavigationStore.getState().goUp();

        const state = useNavigationStore.getState();
        expect(state.currentPath).toBe("/home/user");
    });

    it("should not go up from root", () => {
        useNavigationStore.getState().navigate("/");
        useNavigationStore.getState().goUp();

        const state = useNavigationStore.getState();
        expect(state.currentPath).toBe("/");
        // History should not gain a duplicate "/" entry.
        expect(state.history).toEqual(["/"]);
    });
});
