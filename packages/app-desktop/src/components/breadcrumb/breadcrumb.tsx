import { memo, useMemo, useCallback } from "react";
import { ChevronRight, Pencil } from "lucide-react";
import { parsePath } from "@/lib/path-utils";
import { cn } from "@/lib/utils";

interface BreadcrumbProps {
    path: string;
    onNavigate: (path: string) => void;
    onSwitchToInput: () => void;
}

export const Breadcrumb = memo(function Breadcrumb({ path, onNavigate, onSwitchToInput }: BreadcrumbProps) {
    const segments = useMemo(() => parsePath(path), [path]);

    const handleBarClick = useCallback((e: React.MouseEvent) => {
        // Switch to edit if clicking the bar background (not a segment button)
        if ((e.target as HTMLElement).closest("button")) return;
        onSwitchToInput();
    }, [onSwitchToInput]);

    if (segments.length === 0) return null;

    return (
        <div
            className="group/breadcrumb flex h-8 min-w-0 flex-1 cursor-text items-center overflow-hidden rounded-md border border-border bg-muted px-1"
            onClick={handleBarClick}
            title={path}
        >
            <div className="flex min-w-0 flex-1 items-center overflow-x-auto scrollbar-none">
                {segments.map((segment, index) => (
                    <div key={segment.path} className="flex shrink-0 items-center">
                        {index > 0 && (
                            <ChevronRight className="mx-0.5 size-3 text-muted-foreground" />
                        )}
                        <button
                            onClick={() => onNavigate(segment.path)}
                            className={cn(
                                "rounded px-1.5 py-0.5 text-sm whitespace-nowrap",
                                index === segments.length - 1
                                    ? "font-medium text-foreground"
                                    : "text-muted-foreground hover:bg-accent hover:text-foreground",
                            )}
                        >
                            {segment.name}
                        </button>
                    </div>
                ))}
            </div>
            <button
                onClick={onSwitchToInput}
                className="ml-1 flex size-5 shrink-0 items-center justify-center rounded opacity-0 transition-opacity hover:bg-accent group-hover/breadcrumb:opacity-100"
                title="Edit path"
            >
                <Pencil className="size-3 text-muted-foreground" />
            </button>
        </div>
    );
});
