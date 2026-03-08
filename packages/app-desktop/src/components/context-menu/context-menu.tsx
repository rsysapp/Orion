import { useEffect, useRef, useCallback, memo } from "react";
import { cn } from "@/lib/utils";
import { Separator } from "@/components/ui/separator";

export interface MenuItemDef {
    label: string;
    icon?: React.ReactNode;
    shortcut?: string;
    onClick: () => void;
    disabled?: boolean;
    destructive?: boolean;
}

export interface MenuSeparator {
    separator: true;
}

export type MenuItem = MenuItemDef | MenuSeparator;

function isSeparator(item: MenuItem): item is MenuSeparator {
    return "separator" in item;
}

interface ContextMenuProps {
    x: number;
    y: number;
    items: MenuItem[];
    onClose: () => void;
}

export const ContextMenu = memo(function ContextMenu({ x, y, items, onClose }: ContextMenuProps) {
    const menuRef = useRef<HTMLDivElement>(null);

    const adjustedPosition = useCallback(() => {
        const menu = menuRef.current;
        if (!menu) return { x, y };

        const rect = menu.getBoundingClientRect();
        const adjustedX = x + rect.width > window.innerWidth ? x - rect.width : x;
        const adjustedY = y + rect.height > window.innerHeight ? y - rect.height : y;

        return {
            x: Math.max(0, adjustedX),
            y: Math.max(0, adjustedY),
        };
    }, [x, y]);

    useEffect(() => {
        const menu = menuRef.current;
        if (menu) {
            const pos = adjustedPosition();
            menu.style.left = `${pos.x}px`;
            menu.style.top = `${pos.y}px`;
        }
    }, [adjustedPosition]);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                onClose();
            }
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") onClose();
        };

        setTimeout(() => {
            document.addEventListener("mousedown", handleClickOutside);
            document.addEventListener("keydown", handleKeyDown);
        }, 0);

        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [onClose]);

    return (
        <div
            ref={menuRef}
            className="fixed z-50 min-w-36 rounded-lg bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10"
            style={{ left: x, top: y }}
        >
            {items.map((item, index) => {
                if (isSeparator(item)) {
                    return <Separator key={index} className="-mx-1 my-1" />;
                }

                return (
                    <button
                        key={index}
                        onClick={() => {
                            if (!item.disabled) {
                                item.onClick();
                                onClose();
                            }
                        }}
                        disabled={item.disabled}
                        className={cn(
                            "flex w-full cursor-default items-center gap-1.5 rounded-md px-1.5 py-1 text-left text-sm outline-hidden select-none",
                            item.disabled
                                ? "pointer-events-none opacity-50"
                                : item.destructive
                                  ? "text-destructive hover:bg-destructive/10"
                                  : "hover:bg-accent hover:text-accent-foreground",
                            "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
                        )}
                    >
                        {item.icon && <span className="flex size-4 items-center justify-center">{item.icon}</span>}
                        <span className="flex-1">{item.label}</span>
                        {item.shortcut && (
                            <span className="ml-auto text-xs tracking-widest text-muted-foreground">
                                {item.shortcut}
                            </span>
                        )}
                    </button>
                );
            })}
        </div>
    );
});
