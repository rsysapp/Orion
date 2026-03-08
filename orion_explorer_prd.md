# PRD — Orion Explorer (Cross-Platform File Manager)

## 1. Product Overview

Orion Explorer is a modern cross-platform file manager designed for users who
prefer the workflow and clarity of Windows File Explorer while delivering
native-level performance on macOS, Windows, and Linux.

The application provides a dual-pane interface, powerful navigation,
preview capabilities, and fast filesystem operations with a familiar
hierarchical structure.

Built with Tauri v2 (Rust) and React (TypeScript), it combines the
performance of native desktop apps with the flexibility of a web-based UI.

Target users include developers, power users, and professionals who
frequently manage large volumes of files.

---

## 2. Problem Statement

Many users find their OS default file managers limiting in areas such as:

- Navigation clarity and path awareness
- Multi-pane workflows
- File operation transparency and progress feedback
- Sorting, grouping, and filtering
- Consistent experience across operating systems

Orion Explorer aims to solve these issues by delivering a structured,
fast, and productivity-focused file management experience that works
the same on macOS, Windows, and Linux.

---

## 3. Goals

### Primary Goals

- Provide Windows Explorer-like usability on all platforms
- Enable high-performance file browsing (100ms for 10K files)
- Improve productivity for power users
- Deliver a consistent cross-platform experience

### Secondary Goals

- Platform-native integrations where available (QuickLook, Spotlight, etc.)
- Keyboard-first workflow
- Extensible plugin architecture

---

## 4. Target Users

1. Developers
2. IT professionals
3. Power users managing large directory structures
4. Windows users migrating to macOS (and vice versa)
5. Linux users seeking a polished file manager

---

## 5. Core Features (MVP — Phase 1)

### Navigation

- Sidebar with favorites, mounted volumes, and devices
- Address bar with editable file path
- Breadcrumb navigation
- Back / forward / up navigation history

### File Views

- List view (primary, default)
- Grid/icon view

### File Operations

- Copy / Move / Rename / Delete
- Drag & drop (within app and from/to OS)
- Progress indicators for long operations
- Undo support for file operations

### Preview

- Image preview (inline thumbnails + preview panel)
- Text/code file preview with syntax highlighting
- File metadata display (size, dates, permissions)

### Productivity

- Tabs (multiple locations in one window)
- Keyboard shortcuts (configurable)
- Context menu with common operations

---

## 6. Advanced Features (Phase 2+)

### Phase 2 — Power User Features

- Dual-pane interface
- Batch file operations (bulk rename, bulk move)
- Built-in terminal panel
- Advanced search with filters (size, date, type, content)
- Bookmarks and quick access

### Phase 3 — Ecosystem

- Plugin system for custom commands and views
- SFTP / FTP / SMB remote connections
- Cloud drive integration (S3, Google Drive)
- Git repository status overlays
- Smart folders and file tagging

---

## 7. Competitive Landscape

| App | Platform | Stack | Strengths | Weaknesses |
|-----|----------|-------|-----------|------------|
| Finder | macOS | Native | OS-integrated | Limited power features |
| Windows Explorer | Windows | Native | Familiar UI | Windows only |
| Forklift | macOS | Native | Dual-pane, SFTP | macOS only, paid |
| Commander One | macOS | Native | Dual-pane | macOS only |
| Dolphin | Linux | Qt/C++ | Feature-rich | Linux only, complex |
| **Orion Explorer** | **All** | **Tauri+React** | **Cross-platform, modern UI, fast** | **New entrant** |

---

## 8. System Architecture

```
┌─────────────────────────────────────────────┐
│                  UI Layer                    │
│          React + TypeScript + Tailwind       │
│  ┌──────────┬──────────┬──────────────────┐ │
│  │ Sidebar  │ File List│  Preview Panel   │ │
│  │          │ / Grid   │                  │ │
│  └──────────┴──────────┴──────────────────┘ │
│  ┌──────────────────────────────────────┐   │
│  │  Tabs  │  Address Bar  │  Toolbar    │   │
│  └──────────────────────────────────────┘   │
├─────────────────────────────────────────────┤
│              Tauri IPC Bridge                │
│         (typed commands & events)            │
├─────────────────────────────────────────────┤
│             Application Layer (Rust)         │
│  ┌──────────┬──────────┬──────────────────┐ │
│  │ Nav State│ Command  │  File Operation  │ │
│  │ Manager  │ System   │  Queue           │ │
│  └──────────┴──────────┴──────────────────┘ │
│  ┌──────────┬──────────┬──────────────────┐ │
│  │ Undo /   │ Watcher  │  Metadata        │ │
│  │ History  │ Service  │  Cache           │ │
│  └──────────┴──────────┴──────────────────┘ │
├─────────────────────────────────────────────┤
│             Core Services (Rust)             │
│  ┌──────────┬──────────┬──────────────────┐ │
│  │ FS       │ Directory│  Search          │ │
│  │ Abstrac- │ Indexing │  Engine           │ │
│  │ tion     │          │                  │ │
│  └──────────┴──────────┴──────────────────┘ │
├─────────────────────────────────────────────┤
│           Platform Integration               │
│  macOS: FSEvents, QuickLook, Spotlight       │
│  Windows: ReadDirectoryChanges, Shell API    │
│  Linux: inotify, freedesktop                 │
└─────────────────────────────────────────────┘
```

---

## 9. Technology Stack

| Layer | Technology |
|---|---|
| Frontend Language | TypeScript |
| Frontend Framework | React 19 |
| Styling | Tailwind CSS 4 |
| State Management | Zustand |
| Backend Language | Rust |
| App Framework | Tauri v2 |
| File Watching | notify crate (cross-platform) |
| Async Runtime | Tokio |
| Directory Listing | walkdir / jwalk (parallel) |
| IPC | Tauri command system (typed) |
| Build / Bundle | Vite |
| Package Manager | pnpm |

---

## 10. Performance Requirements

- Directory listing under 100ms for folders with up to 10,000 files
- UI remains responsive (60fps) during heavy file operations
- File operations show real-time progress indicators
- Virtualized file list rendering (handle 100K+ items without lag)
- Asynchronous file metadata loading (size, thumbnails)
- App startup under 500ms

---

## 11. Security Considerations

- Follow OS-level permission models on all platforms
- Respect filesystem permission boundaries
- Request user consent for sensitive folders (macOS sandbox if App Store)
- No background indexing without explicit permission
- No telemetry or data collection without opt-in
- Code signing and notarization for macOS distribution
- MSI/NSIS signing for Windows distribution

---

## 12. Platform-Specific Notes

### macOS
- Distribute via DMG (direct download) or Mac App Store
- Code signing + notarization required
- Integrate QuickLook for previews where available
- Support native drag & drop pasteboard

### Windows
- Distribute via MSI or NSIS installer
- Register as file handler (optional, user-initiated)
- Support Windows Shell extensions for context menu integration

### Linux
- Distribute via AppImage, .deb, and Flatpak
- Support freedesktop standards (icons, MIME types, desktop entry)
- GTK/WebKit2GTK as webview backend

---

## 13. Development Phases

### Phase 1 — MVP (3 Months)

- Project scaffolding (Tauri v2 + React + Tailwind)
- Sidebar with favorites and volumes
- File list view with sorting (name, size, date, type)
- Address bar with breadcrumb navigation
- Basic file operations (copy, move, rename, delete)
- Drag & drop support
- Tabs
- Keyboard shortcuts
- File/image preview panel
- macOS and Windows builds

### Phase 2 — Power User Features (2 Months)

- Dual-pane interface
- Batch file operations (bulk rename)
- Built-in terminal panel
- Advanced search with filters
- Grid/icon view mode
- Linux builds
- Configurable keyboard shortcuts

### Phase 3 — Ecosystem (3 Months)

- Plugin system
- Remote connections (SFTP, SMB)
- Cloud drive integration
- Git status overlays
- Smart folders and tagging
- Auto-updater (Tauri updater plugin)

---

## 14. Monetization Strategy

### Free Version

- Full file browsing and navigation
- All file operations
- Tabs
- Single-pane view
- Keyboard shortcuts

### Pro Version (one-time purchase)

- Dual-pane mode
- Batch rename tools
- Built-in terminal
- Remote connections (SFTP, SMB)
- Cloud integrations
- Priority support

---

## 15. Success Metrics

- MVP functional on macOS + Windows within 3 months
- App startup under 500ms
- Directory load under 100ms for 10K files
- Smooth 60fps scrolling through large file lists
- Zero data loss from file operations
