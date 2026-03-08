import { Plus, X } from "lucide-react";
import { useTabsStore, type Tab } from "@/stores/tabs-store";
import { useNavigationStore } from "@/stores/navigation-store";
import { cn } from "@/lib/utils";

export function TabBar() {
    const { tabs, activeTabId, addTab, removeTab, setActiveTab } =
        useTabsStore();
    const { currentPath, navigate } = useNavigationStore();

    const handleTabClick = (tab: Tab) => {
        setActiveTab(tab.id);
        navigate(tab.path);
    };

    const handleNewTab = () => {
        addTab(currentPath || "/");
    };

    const handleCloseTab = (
        event: React.MouseEvent,
        tabId: string,
    ) => {
        event.stopPropagation();
        const { tabs: currentTabs, activeTabId: currentActive } =
            useTabsStore.getState();

        // Find the tab we're about to close and potentially switch to.
        const closingIndex = currentTabs.findIndex((t) => t.id === tabId);
        const isClosingActive = currentActive === tabId;

        removeTab(tabId);

        // If we closed the active tab, navigate to the newly-active tab's path.
        if (isClosingActive) {
            const remaining = currentTabs.filter((t) => t.id !== tabId);
            if (remaining.length > 0) {
                const newIndex = Math.min(closingIndex, remaining.length - 1);
                navigate(remaining[newIndex].path);
            }
        }
    };

    // Don't render the tab bar if there are 0 or 1 tabs.
    if (tabs.length <= 1) {
        return (
            <div className="flex h-8 items-center border-b border-border bg-muted/30 px-1">
                <button
                    onClick={handleNewTab}
                    className="flex size-6 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
                    title="New tab"
                >
                    <Plus className="size-3.5" />
                </button>
            </div>
        );
    }

    return (
        <div className="flex h-8 items-center gap-0 border-b border-border bg-muted/30 px-1">
            {tabs.map((tab) => (
                <div
                    key={tab.id}
                    onClick={() => handleTabClick(tab)}
                    className={cn(
                        "group flex h-7 max-w-[200px] min-w-[100px] cursor-default items-center gap-1 rounded-t-md border-x border-t px-2 text-xs",
                        tab.id === activeTabId
                            ? "border-border bg-background text-foreground"
                            : "border-transparent text-muted-foreground hover:bg-accent/50 hover:text-foreground",
                    )}
                    title={tab.path}
                >
                    <span className="flex-1 truncate">{tab.label}</span>
                    <button
                        onClick={(e) => handleCloseTab(e, tab.id)}
                        className={cn(
                            "flex size-4 shrink-0 items-center justify-center rounded-sm",
                            tab.id === activeTabId
                                ? "text-muted-foreground hover:bg-accent hover:text-foreground"
                                : "text-transparent group-hover:text-muted-foreground group-hover:hover:bg-accent group-hover:hover:text-foreground",
                        )}
                        title="Close tab"
                    >
                        <X className="size-3" />
                    </button>
                </div>
            ))}
            <button
                onClick={handleNewTab}
                className="flex size-6 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
                title="New tab"
            >
                <Plus className="size-3.5" />
            </button>
        </div>
    );
}
