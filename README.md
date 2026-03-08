<p align="center">
  <img src="packages/app-desktop/src-tauri/icons/orion.svg" width="128" height="128" alt="Orion Explorer">
</p>

<h1 align="center">Orion Explorer</h1>

<p align="center">
  A modern, cross-platform file manager built for power users.<br>
  Fast, beautiful, and designed for the way you work.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-blue" alt="Platforms">
  <img src="https://img.shields.io/badge/license-MIT-green" alt="License">
  <img src="https://img.shields.io/badge/status-in%20development-orange" alt="Status">
</p>

---

## About

Orion Explorer is a cross-platform file manager that combines the workflow clarity of Windows File Explorer with native-level performance on macOS, Windows, and Linux.

Built with **Tauri v2** (Rust) and **React** (TypeScript), it delivers fast filesystem operations, a familiar hierarchical interface, and a polished UI across all platforms.

## Features

- **Fast directory browsing** — < 100ms for 10K files with virtualized scrolling
- **Dual-pane interface** — split view for efficient file management
- **File preview** — thumbnails and previews for images, text, and more
- **Breadcrumb navigation** — quick path awareness and traversal
- **Tab support** — multiple locations open at once
- **Bookmarks & tags** — organize your filesystem your way
- **Directory watching** — real-time updates when files change
- **Keyboard-first** — platform-aware shortcuts (Cmd on macOS, Ctrl on Windows/Linux)
- **Trash-safe deletes** — files go to the system trash, not permanent deletion
- **Cross-platform** — consistent experience on macOS, Windows, and Linux

## Tech Stack

| Layer    | Technology                 |
| -------- | -------------------------- |
| Backend  | Rust, Tauri v2             |
| Frontend | React 19, TypeScript, Vite |
| Styling  | TailwindCSS 4, shadcn/ui   |
| State    | Zustand                    |
| Routing  | React Router 7             |
| Testing  | Vitest, Playwright         |

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) 18+
- [pnpm](https://pnpm.io/) 9+
- [Rust](https://rustup.rs/) 1.77+
- Platform-specific Tauri dependencies — see the [Tauri v2 prerequisites](https://v2.tauri.app/start/prerequisites/)

### Setup

```bash
# Clone the repository
git clone https://github.com/user/orion.git
cd orion

# Install dependencies
pnpm install

# Start development
pnpm dev
```

### Commands

```bash
pnpm dev          # Start Tauri dev (frontend + backend)
pnpm build        # Build all packages
pnpm lint         # ESLint with auto-fix
pnpm test         # Run all tests
pnpm typecheck    # TypeScript type checking
```

## Project Structure

```
packages/
├── app-desktop/          # Tauri v2 desktop app
│   ├── src/              # React frontend
│   │   ├── components/   # UI components (sidebar, file-list, preview, toolbar)
│   │   ├── hooks/        # Custom React hooks
│   │   ├── stores/       # Zustand state stores
│   │   └── lib/          # Utilities, Tauri IPC wrappers
│   └── src-tauri/        # Rust backend
│       ├── src/commands/ # Tauri IPC commands
│       └── src/watcher/  # Directory watching
└── shared/               # Shared TypeScript types and utilities
```

## Contributing

Contributions are welcome! Please open an issue first to discuss what you'd like to change.

## License

[MIT](LICENSE)
