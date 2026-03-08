/**
 * Parse a path into breadcrumb segments.
 * "/Users/jane/Documents" → [
 *   { name: "/", path: "/" },
 *   { name: "Users", path: "/Users" },
 *   { name: "jane", path: "/Users/jane" },
 *   { name: "Documents", path: "/Users/jane/Documents" }
 * ]
 */
export interface BreadcrumbSegment {
    name: string;
    path: string;
}

export function parsePath(path: string): BreadcrumbSegment[] {
    if (!path) return [];

    // Handle Windows drive paths (C:\...)
    const isWindows = /^[A-Z]:\\/i.test(path);

    if (isWindows) {
        const parts = path.split("\\").filter(Boolean);
        const segments: BreadcrumbSegment[] = [];
        let currentPath = "";

        for (const part of parts) {
            currentPath = currentPath ? `${currentPath}\\${part}` : part;
            // First part is drive letter like "C:", display as "C:\"
            segments.push({
                name: segments.length === 0 ? `${part}\\` : part,
                path: segments.length === 0 ? `${currentPath}\\` : currentPath,
            });
        }
        return segments;
    }

    // Unix paths
    const parts = path.split("/").filter(Boolean);
    const segments: BreadcrumbSegment[] = [{ name: "/", path: "/" }];

    let currentPath = "";
    for (const part of parts) {
        currentPath += `/${part}`;
        segments.push({ name: part, path: currentPath });
    }

    return segments;
}

export function getParentPath(path: string): string {
    if (path === "/" || path === "") return "/";
    const parts = path.replace(/\/$/, "").split("/");
    parts.pop();
    return parts.length === 1 ? "/" : parts.join("/");
}
