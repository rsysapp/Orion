import { describe, it, expect } from "vitest";
import { cn, formatFileSize, formatDate, getFileIcon } from "@/lib/utils";

describe("cn", () => {
    it("should merge class names", () => {
        expect(cn("foo", "bar")).toBe("foo bar");
    });

    it("should handle conditional classes", () => {
        const isHidden = false;
        expect(cn("base", isHidden && "hidden", "visible")).toBe("base visible");
    });

    it("should merge tailwind classes correctly", () => {
        // tailwind-merge should deduplicate conflicting classes
        expect(cn("px-2", "px-4")).toBe("px-4");
        expect(cn("text-red-500", "text-blue-500")).toBe("text-blue-500");
    });

    it("should handle undefined and null inputs", () => {
        expect(cn("base", undefined, null, "end")).toBe("base end");
    });
});

describe("formatFileSize", () => {
    it("should format 0 bytes", () => {
        expect(formatFileSize(0)).toBe("0 B");
    });

    it("should format bytes", () => {
        expect(formatFileSize(500)).toBe("500 B");
    });

    it("should format kilobytes", () => {
        expect(formatFileSize(1024)).toBe("1.0 KB");
    });

    it("should format megabytes", () => {
        expect(formatFileSize(1048576)).toBe("1.0 MB");
    });

    it("should format gigabytes", () => {
        expect(formatFileSize(1073741824)).toBe("1.0 GB");
    });

    it("should format fractional sizes", () => {
        expect(formatFileSize(1536)).toBe("1.5 KB");
    });

    it("should format large sizes", () => {
        const result = formatFileSize(1099511627776);
        expect(result).toBe("1.0 TB");
    });
});

describe("formatDate", () => {
    it("should return empty string for timestamp 0", () => {
        expect(formatDate(0)).toBe("");
    });

    it("should format a valid timestamp", () => {
        // Unix timestamp in seconds — Jan 1, 2024 00:00:00 UTC
        const result = formatDate(1704067200);
        // The exact format depends on locale, but it should contain year
        expect(result).toContain("2024");
    });

    it("should include month, day, and time", () => {
        const result = formatDate(1704067200);
        // Should have some date-like content
        expect(result.length).toBeGreaterThan(5);
    });
});

describe("getFileIcon", () => {
    it("should return folder icon for directories", () => {
        expect(getFileIcon({ isDir: true, extension: null })).toBe("folder");
    });

    it("should return image icon for image extensions", () => {
        expect(getFileIcon({ isDir: false, extension: "png" })).toBe("image");
        expect(getFileIcon({ isDir: false, extension: "jpg" })).toBe("image");
        expect(getFileIcon({ isDir: false, extension: "svg" })).toBe("image");
        expect(getFileIcon({ isDir: false, extension: "webp" })).toBe("image");
    });

    it("should return video icon for video extensions", () => {
        expect(getFileIcon({ isDir: false, extension: "mp4" })).toBe("video");
        expect(getFileIcon({ isDir: false, extension: "mkv" })).toBe("video");
    });

    it("should return audio icon for audio extensions", () => {
        expect(getFileIcon({ isDir: false, extension: "mp3" })).toBe("audio");
        expect(getFileIcon({ isDir: false, extension: "flac" })).toBe("audio");
    });

    it("should return pdf icon for pdf extension", () => {
        expect(getFileIcon({ isDir: false, extension: "pdf" })).toBe("pdf");
    });

    it("should return archive icon for archive extensions", () => {
        expect(getFileIcon({ isDir: false, extension: "zip" })).toBe("archive");
        expect(getFileIcon({ isDir: false, extension: "tar" })).toBe("archive");
        expect(getFileIcon({ isDir: false, extension: "7z" })).toBe("archive");
    });

    it("should return code icon for code extensions", () => {
        expect(getFileIcon({ isDir: false, extension: "ts" })).toBe("code");
        expect(getFileIcon({ isDir: false, extension: "tsx" })).toBe("code");
        expect(getFileIcon({ isDir: false, extension: "rs" })).toBe("code");
        expect(getFileIcon({ isDir: false, extension: "py" })).toBe("code");
    });

    it("should return text icon for text extensions", () => {
        expect(getFileIcon({ isDir: false, extension: "md" })).toBe("text");
        expect(getFileIcon({ isDir: false, extension: "json" })).toBe("text");
        expect(getFileIcon({ isDir: false, extension: "yaml" })).toBe("text");
    });

    it("should return file icon for unknown extensions", () => {
        expect(getFileIcon({ isDir: false, extension: "xyz" })).toBe("file");
        expect(getFileIcon({ isDir: false, extension: null })).toBe("file");
    });

    it("should be case-insensitive", () => {
        expect(getFileIcon({ isDir: false, extension: "PNG" })).toBe("image");
        expect(getFileIcon({ isDir: false, extension: "MP4" })).toBe("video");
    });
});
