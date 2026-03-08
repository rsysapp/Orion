import { AlertTriangle, File, Folder } from "lucide-react";
import type { FileEntry } from "@/lib/tauri-commands";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogMedia,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface DeleteConfirmDialogProps {
    files: FileEntry[];
    onConfirm: () => void;
    onCancel: () => void;
}

export function DeleteConfirmDialog({ files, onConfirm, onCancel }: DeleteConfirmDialogProps) {
    const isSingle = files.length === 1;
    const dirCount = files.filter((f) => f.isDir).length;
    const fileCount = files.length - dirCount;

    const summary = () => {
        const parts: string[] = [];
        if (fileCount > 0) parts.push(`${fileCount} file${fileCount > 1 ? "s" : ""}`);
        if (dirCount > 0) parts.push(`${dirCount} folder${dirCount > 1 ? "s" : ""}`);
        return parts.join(" and ");
    };

    return (
        <AlertDialog open onOpenChange={(open) => { if (!open) onCancel(); }}>
            <AlertDialogContent size="default">
                <AlertDialogHeader>
                    <AlertDialogMedia className="bg-red-500/10">
                        <AlertTriangle className="size-5 text-red-500" />
                    </AlertDialogMedia>
                    <AlertDialogTitle>
                        Delete {isSingle ? (files[0].isDir ? "Folder" : "File") : "Items"}
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                        {isSingle
                            ? `Are you sure you want to delete "${files[0].name}"?`
                            : `Are you sure you want to delete ${summary()}?`}
                    </AlertDialogDescription>
                </AlertDialogHeader>

                {/* File list preview (show up to 5) */}
                {files.length > 1 && (
                    <div className="max-h-[120px] overflow-y-auto rounded-md border border-border bg-muted/50 p-2">
                        {files.slice(0, 5).map((file) => (
                            <div
                                key={file.path}
                                className="flex items-center gap-2 py-0.5 text-xs text-foreground"
                            >
                                {file.isDir ? (
                                    <Folder className="size-3.5 text-blue-500" />
                                ) : (
                                    <File className="size-3.5" />
                                )}
                                <span className="truncate">{file.name}</span>
                            </div>
                        ))}
                        {files.length > 5 && (
                            <p className="mt-1 text-xs text-muted-foreground">
                                ...and {files.length - 5} more
                            </p>
                        )}
                    </div>
                )}

                <p className="text-xs text-muted-foreground">
                    {dirCount > 0
                        ? "This will permanently delete the selected items and all their contents. This action cannot be undone."
                        : "This action cannot be undone."}
                </p>

                <AlertDialogFooter>
                    <AlertDialogCancel onClick={onCancel}>Cancel</AlertDialogCancel>
                    <AlertDialogAction variant="destructive" onClick={onConfirm}>
                        Delete
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
