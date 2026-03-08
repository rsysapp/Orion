import { useState } from "react";
import { AlertTriangle, File, Folder } from "lucide-react";
import type { ConflictInfo } from "@/lib/tauri-commands";
import { formatFileSize } from "@/lib/utils";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export type ConflictAction = "replace" | "skip" | "rename";

export interface ConflictResult {
    replacePaths: string[];
    skipPaths: string[];
    renamePaths: string[];
}

interface ConflictDialogProps {
    conflicts: ConflictInfo[];
    operation: "copy" | "move";
    onResolve: (result: ConflictResult) => void;
    onCancel: () => void;
}

export function ConflictDialog({ conflicts, operation, onResolve, onCancel }: ConflictDialogProps) {
    const [currentIndex, setCurrentIndex] = useState(0);
    const [results, setResults] = useState<Map<string, ConflictAction>>(new Map());

    const current = conflicts[currentIndex];
    const isLast = currentIndex === conflicts.length - 1;
    const isSingle = conflicts.length === 1;

    const resolveAction = (action: ConflictAction, all: boolean) => {
        if (all) {
            const newResults = new Map(results);
            for (let i = currentIndex; i < conflicts.length; i++) {
                newResults.set(conflicts[i].sourcePath, action);
            }
            finalize(newResults);
            return;
        }

        const newResults = new Map(results);
        newResults.set(current.sourcePath, action);
        setResults(newResults);

        if (isLast) {
            finalize(newResults);
        } else {
            setCurrentIndex(currentIndex + 1);
        }
    };

    const finalize = (finalResults: Map<string, ConflictAction>) => {
        const result: ConflictResult = {
            replacePaths: [],
            skipPaths: [],
            renamePaths: [],
        };

        for (const [path, action] of finalResults) {
            switch (action) {
                case "replace":
                    result.replacePaths.push(path);
                    break;
                case "skip":
                    result.skipPaths.push(path);
                    break;
                case "rename":
                    result.renamePaths.push(path);
                    break;
            }
        }

        onResolve(result);
    };

    return (
        <Dialog open onOpenChange={(open) => { if (!open) onCancel(); }}>
            <DialogContent showCloseButton={false} className="sm:max-w-md">
                <DialogHeader>
                    <div className="flex items-center gap-2">
                        <AlertTriangle className="size-5 shrink-0 text-yellow-500" />
                        <DialogTitle>File Already Exists</DialogTitle>
                    </div>
                    <DialogDescription>
                        {conflicts.length > 1
                            ? `${conflicts.length} files conflict — resolving ${currentIndex + 1} of ${conflicts.length}`
                            : "A file with this name already exists in the destination"}
                    </DialogDescription>
                </DialogHeader>

                {/* Conflict details */}
                <div className="rounded-md border border-border bg-muted/50 p-3">
                    <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                        {current.sourceIsDir ? <Folder className="size-4 text-blue-500" /> : <File className="size-4" />}
                        {current.sourceName}
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                        <div>
                            <span className="font-medium text-foreground">Source:</span>{" "}
                            {formatFileSize(current.sourceSize)}
                        </div>
                        <div>
                            <span className="font-medium text-foreground">Destination:</span>{" "}
                            {formatFileSize(current.destSize)}
                        </div>
                    </div>
                </div>

                {/* Action buttons */}
                <div className="flex flex-col gap-2">
                    <div className="flex gap-2">
                        <Button onClick={() => resolveAction("replace", false)} className="flex-1">
                            Replace
                        </Button>
                        <Button variant="outline" onClick={() => resolveAction("skip", false)} className="flex-1">
                            Skip
                        </Button>
                        <Button variant="outline" onClick={() => resolveAction("rename", false)} className="flex-1">
                            Keep Both
                        </Button>
                    </div>

                    {!isSingle && (
                        <div className="flex gap-2">
                            <Button variant="ghost" size="sm" onClick={() => resolveAction("replace", true)} className="flex-1">
                                Replace All
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => resolveAction("skip", true)} className="flex-1">
                                Skip All
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => resolveAction("rename", true)} className="flex-1">
                                Keep All
                            </Button>
                        </div>
                    )}

                    <Button variant="link" size="sm" onClick={onCancel} className="text-muted-foreground">
                        Cancel {operation}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
