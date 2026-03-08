import { useEffect, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { Loader2 } from "lucide-react";
import type { CopyProgress } from "@/lib/tauri-commands";
import { formatFileSize } from "@/lib/utils";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";

interface ProgressDialogProps {
    operation: "copy" | "move";
    onClose: () => void;
}

export function ProgressDialog({ operation, onClose }: ProgressDialogProps) {
    const [progress, setProgress] = useState<CopyProgress | null>(null);

    useEffect(() => {
        const unlisten = listen<CopyProgress>("copy-progress", (event) => {
            setProgress(event.payload);
            if (event.payload.filesDone === event.payload.filesTotal && event.payload.filesTotal > 0) {
                setTimeout(onClose, 500);
            }
        });

        return () => {
            unlisten.then((fn) => fn());
        };
    }, [onClose]);

    const percentage = progress && progress.bytesTotal > 0
        ? Math.round((progress.bytesDone / progress.bytesTotal) * 100)
        : progress && progress.filesTotal > 0
            ? Math.round((progress.filesDone / progress.filesTotal) * 100)
            : 0;

    return (
        <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
            <DialogContent className="sm:max-w-sm">
                <DialogHeader>
                    <DialogTitle>
                        {operation === "copy" ? "Copying Files" : "Moving Files"}
                    </DialogTitle>
                </DialogHeader>

                {progress ? (
                    <div className="space-y-3">
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <span className="truncate">{progress.currentFile || "Finishing..."}</span>
                        </div>

                        {/* Progress bar */}
                        <div className="h-2 overflow-hidden rounded-full bg-muted">
                            <div
                                className="h-full rounded-full bg-primary transition-all duration-300"
                                style={{ width: `${percentage}%` }}
                            />
                        </div>

                        <div className="flex justify-between text-[10px] text-muted-foreground">
                            <span>
                                {progress.filesDone} / {progress.filesTotal} files
                            </span>
                            {progress.bytesTotal > 0 && (
                                <span>
                                    {formatFileSize(progress.bytesDone)} / {formatFileSize(progress.bytesTotal)}
                                </span>
                            )}
                        </div>
                    </div>
                ) : (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Loader2 className="size-4 animate-spin" />
                        Preparing...
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}
