import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

export function formatFileSize(bytes: number): string {
    if (bytes === 0) return "0 B";
    const units = ["B", "KB", "MB", "GB", "TB"];
    const index = Math.floor(Math.log(bytes) / Math.log(1024));
    const size = bytes / Math.pow(1024, index);
    return `${size.toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

export function formatDate(timestamp: number): string {
    if (timestamp === 0) return "";
    return new Date(timestamp * 1000).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

export function getFileType(entry: { isDir: boolean; extension: string | null }): string {
    if (entry.isDir) return "Folder";
    if (!entry.extension) return "File";
    const ext = entry.extension.toLowerCase();
    const map: Record<string, string> = {
        png: "PNG Image", jpg: "JPEG Image", jpeg: "JPEG Image", gif: "GIF Image",
        svg: "SVG Image", webp: "WebP Image", bmp: "BMP Image", ico: "Icon",
        mp4: "MP4 Video", mov: "MOV Video", avi: "AVI Video", mkv: "MKV Video", webm: "WebM Video",
        mp3: "MP3 Audio", wav: "WAV Audio", flac: "FLAC Audio", ogg: "OGG Audio", aac: "AAC Audio",
        pdf: "PDF Document",
        zip: "ZIP Archive", tar: "TAR Archive", gz: "GZ Archive", rar: "RAR Archive", "7z": "7Z Archive",
        ts: "TypeScript", tsx: "TypeScript JSX", js: "JavaScript", jsx: "JavaScript JSX",
        rs: "Rust Source", py: "Python Script", go: "Go Source", java: "Java Source",
        c: "C Source", cpp: "C++ Source", h: "C Header", cs: "C# Source", rb: "Ruby Script",
        sh: "Shell Script", bat: "Batch File", ps1: "PowerShell",
        md: "Markdown", txt: "Text File", json: "JSON", yaml: "YAML", yml: "YAML",
        toml: "TOML", xml: "XML", csv: "CSV", html: "HTML", css: "CSS", scss: "SCSS",
        sql: "SQL", graphql: "GraphQL", proto: "Protobuf",
        doc: "Word Document", docx: "Word Document", xls: "Excel Spreadsheet",
        xlsx: "Excel Spreadsheet", ppt: "PowerPoint", pptx: "PowerPoint",
        exe: "Executable", dmg: "Disk Image", iso: "Disk Image", app: "Application",
        ttf: "TrueType Font", otf: "OpenType Font", woff: "Web Font", woff2: "Web Font",
    };
    return map[ext] ?? `${ext.toUpperCase()} File`;
}

export function getFileIcon(entry: { isDir: boolean; extension: string | null }): string {
    if (entry.isDir) return "folder";
    switch (entry.extension?.toLowerCase()) {
        case "png":
        case "jpg":
        case "jpeg":
        case "gif":
        case "svg":
        case "webp":
            return "image";
        case "mp4":
        case "mov":
        case "avi":
        case "mkv":
            return "video";
        case "mp3":
        case "wav":
        case "flac":
        case "ogg":
            return "audio";
        case "pdf":
            return "pdf";
        case "zip":
        case "tar":
        case "gz":
        case "rar":
        case "7z":
            return "archive";
        case "ts":
        case "tsx":
        case "js":
        case "jsx":
        case "rs":
        case "py":
        case "go":
        case "java":
        case "c":
        case "cpp":
        case "h":
            return "code";
        case "md":
        case "txt":
        case "json":
        case "yaml":
        case "yml":
        case "toml":
        case "xml":
        case "csv":
            return "text";
        default:
            return "file";
    }
}
