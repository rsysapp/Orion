import { useState, useRef, useEffect } from "react";
import {
    ArrowLeft,
    ArrowRight,
    ArrowUp,
    LayoutGrid,
    List,
    Eye,
    EyeOff,
    AlertCircle,
} from "lucide-react";
import { useNavigationStore } from "@/stores/navigation-store";
import { usePreferencesStore } from "@/stores/preferences-store";
import { validatePath } from "@/lib/tauri-commands";
import { Breadcrumb } from "@/components/breadcrumb/breadcrumb";
import { cn } from "@/lib/utils";

export function Toolbar() {
    const { currentPath, canGoBack, canGoForward, goBack, goForward, goUp, navigate } =
        useNavigationStore();
    const { viewMode, setViewMode, showPreviewPanel, togglePreviewPanel } =
        usePreferencesStore();

    const [isEditingPath, setIsEditingPath] = useState(false);
    const [editValue, setEditValue] = useState("");
    const [pathError, setPathError] = useState<string | null>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    // Focus input when switching to edit mode
    useEffect(() => {
        if (isEditingPath && inputRef.current) {
            inputRef.current.focus();
            inputRef.current.select();
        }
    }, [isEditingPath]);

    // Clear error when path changes
    useEffect(() => {
        setPathError(null);
    }, [currentPath]);

    const switchToEdit = () => {
        setEditValue(currentPath);
        setPathError(null);
        setIsEditingPath(true);
    };

    const handlePathSubmit = async () => {
        const target = editValue.trim();
        if (!target) return;

        try {
            const exists = await validatePath(target);
            if (exists) {
                navigate(target);
                setIsEditingPath(false);
                setPathError(null);
            } else {
                setPathError("Path does not exist");
            }
        } catch {
            setPathError("Failed to validate path");
        }
    };

    const handlePathKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
        if (event.key === "Enter") {
            handlePathSubmit();
        } else if (event.key === "Escape") {
            setIsEditingPath(false);
            setPathError(null);
        }
    };

    const handlePathBlur = () => {
        // Small delay to allow click events to fire first
        setTimeout(() => {
            setIsEditingPath(false);
            setPathError(null);
        }, 150);
    };

    return (
        <div className="flex h-12 items-center gap-1 border-b border-border bg-background px-2">
            {/* Navigation buttons */}
            <button
                onClick={goBack}
                disabled={!canGoBack}
                className={cn(
                    "flex size-8 items-center justify-center rounded-md",
                    canGoBack
                        ? "hover:bg-accent text-foreground"
                        : "text-muted-foreground opacity-50",
                )}
                title="Back"
            >
                <ArrowLeft className="size-4" />
            </button>
            <button
                onClick={goForward}
                disabled={!canGoForward}
                className={cn(
                    "flex size-8 items-center justify-center rounded-md",
                    canGoForward
                        ? "hover:bg-accent text-foreground"
                        : "text-muted-foreground opacity-50",
                )}
                title="Forward"
            >
                <ArrowRight className="size-4" />
            </button>
            <button
                onClick={goUp}
                className="flex size-8 items-center justify-center rounded-md text-foreground hover:bg-accent"
                title="Up"
            >
                <ArrowUp className="size-4" />
            </button>

            {/* Address bar: breadcrumb or editable input */}
            <div className="relative flex-1 px-2">
                {isEditingPath ? (
                    <div className="relative">
                        <input
                            ref={inputRef}
                            type="text"
                            value={editValue}
                            onChange={(event) => {
                                setEditValue(event.target.value);
                                setPathError(null);
                            }}
                            onKeyDown={handlePathKeyDown}
                            onBlur={handlePathBlur}
                            className={cn(
                                "h-8 w-full rounded-md border bg-muted px-3 text-sm text-foreground outline-none",
                                pathError
                                    ? "border-destructive focus:border-destructive"
                                    : "border-border focus:border-primary",
                            )}
                            placeholder="Enter path..."
                        />
                        {pathError && (
                            <div className="absolute top-full left-0 z-50 mt-1 flex items-center gap-1.5 rounded-md border border-destructive/30 bg-destructive/10 px-2 py-1 text-xs text-destructive">
                                <AlertCircle className="size-3" />
                                {pathError}
                            </div>
                        )}
                    </div>
                ) : (
                    <Breadcrumb
                        path={currentPath}
                        onNavigate={navigate}
                        onSwitchToInput={switchToEdit}
                    />
                )}
            </div>

            {/* View options */}
            <button
                onClick={() => setViewMode("list")}
                className={cn(
                    "flex size-8 items-center justify-center rounded-md",
                    viewMode === "list"
                        ? "bg-accent text-foreground"
                        : "text-muted-foreground hover:bg-accent",
                )}
                title="List view"
            >
                <List className="size-4" />
            </button>
            <button
                onClick={() => setViewMode("grid")}
                className={cn(
                    "flex size-8 items-center justify-center rounded-md",
                    viewMode === "grid"
                        ? "bg-accent text-foreground"
                        : "text-muted-foreground hover:bg-accent",
                )}
                title="Grid view"
            >
                <LayoutGrid className="size-4" />
            </button>

            <div className="mx-1 h-5 w-px bg-border" />

            <button
                onClick={togglePreviewPanel}
                className={cn(
                    "flex size-8 items-center justify-center rounded-md",
                    showPreviewPanel
                        ? "bg-accent text-foreground"
                        : "text-muted-foreground hover:bg-accent",
                )}
                title={showPreviewPanel ? "Hide preview" : "Show preview"}
            >
                {showPreviewPanel ? (
                    <Eye className="size-4" />
                ) : (
                    <EyeOff className="size-4" />
                )}
            </button>
        </div>
    );
}
