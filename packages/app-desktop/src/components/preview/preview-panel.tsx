import { File, FileImage, Folder } from "lucide-react";
import { useSelectionStore } from "@/stores/selection-store";
import { formatFileSize, formatDate, getFileIcon } from "@/lib/utils";

export function PreviewPanel() {
    const { selectedFiles } = useSelectionStore();
    const selectedFile = selectedFiles.length === 1 ? selectedFiles[0] : null;

    if (!selectedFile) {
        return (
            <div className="flex h-full w-72 flex-col items-center justify-center border-l border-border bg-sidebar p-4 text-muted-foreground">
                <File className="mb-2 size-8" />
                <p className="text-sm">
                    {selectedFiles.length === 0
                        ? "Select a file to preview"
                        : `${selectedFiles.length} items selected`}
                </p>
            </div>
        );
    }

    const iconType = getFileIcon(selectedFile);

    return (
        <div className="flex h-full w-72 flex-col border-l border-border bg-sidebar">
            {/* Preview area */}
            <div className="flex h-48 items-center justify-center border-b border-border bg-muted/30">
                {selectedFile.isDir ? (
                    <Folder className="size-16 text-blue-500" />
                ) : iconType === "image" ? (
                    <FileImage className="size-16 text-green-500" />
                ) : (
                    <File className="size-16 text-muted-foreground" />
                )}
            </div>

            {/* File info */}
            <div className="flex-1 overflow-y-auto p-4">
                <h3 className="mb-4 break-all text-sm font-medium text-foreground">
                    {selectedFile.name}
                </h3>

                <dl className="space-y-3 text-xs">
                    <div>
                        <dt className="text-muted-foreground">Type</dt>
                        <dd className="text-foreground">
                            {selectedFile.isDir
                                ? "Folder"
                                : selectedFile.extension?.toUpperCase() ?? "File"}
                        </dd>
                    </div>

                    {!selectedFile.isDir && (
                        <div>
                            <dt className="text-muted-foreground">Size</dt>
                            <dd className="text-foreground">
                                {formatFileSize(selectedFile.size)}
                            </dd>
                        </div>
                    )}

                    <div>
                        <dt className="text-muted-foreground">Modified</dt>
                        <dd className="text-foreground">
                            {formatDate(selectedFile.modified)}
                        </dd>
                    </div>

                    <div>
                        <dt className="text-muted-foreground">Path</dt>
                        <dd className="break-all text-foreground">
                            {selectedFile.path}
                        </dd>
                    </div>

                    {selectedFile.isSymlink && (
                        <div>
                            <dt className="text-muted-foreground">Symlink</dt>
                            <dd className="text-foreground">Yes</dd>
                        </div>
                    )}
                </dl>
            </div>
        </div>
    );
}
