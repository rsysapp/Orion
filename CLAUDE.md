# Orion Explorer

Cross-platform file manager built with Tauri v2 + React + TypeScript.

## Session Start

**IMPORTANT**: At the start of each session, analyze the project structure before making changes:

1. Check existing file patterns and conventions in the relevant directories
2. Look for similar implementations to follow as examples
3. Understand the naming conventions used
4. Review recent changes in git status to understand current work context

## Architecture

pnpm monorepo:

- `packages/app-desktop` — Tauri v2 desktop app (React frontend + Rust backend)
- `packages/shared` — Shared TypeScript types and utilities

```
packages/app-desktop/
├── src/                    # React frontend (Vite)
│   ├── components/         # Reusable UI components
│   │   ├── ui/             # Base UI components (shadcn/ui)
│   │   ├── sidebar/        # Sidebar navigation
│   │   ├── file-list/      # File list/grid views
│   │   ├── preview/        # File preview panel
│   │   └── toolbar/        # Address bar, toolbar
│   ├── hooks/              # Custom React hooks
│   ├── stores/             # Zustand state stores
│   ├── lib/                # Utilities, Tauri IPC wrappers
│   ├── pages/              # Top-level page layouts
│   └── assets/             # Static assets
├── src-tauri/
│   ├── src/
│   │   ├── main.rs         # Tauri entry point
│   │   ├── commands/       # Tauri IPC commands (Rust)
│   │   ├── fs/             # Filesystem operations
│   │   ├── watcher/        # Directory watching (notify crate)
│   │   └── platform/       # Platform-specific code
│   ├── Cargo.toml
│   └── tauri.conf.json
└── package.json

packages/shared/
├── src/
│   ├── types/              # Shared TypeScript types
│   └── constants/          # Shared constants
└── package.json
```

## Commands

```bash
pnpm dev              # Start Tauri dev (frontend + backend)
pnpm build            # Build all packages
pnpm lint             # ESLint with auto-fix
pnpm test             # Run all tests
pnpm typecheck        # TypeScript type checking

# Package-specific
pnpm --filter @orion/app-desktop tauri dev     # Tauri dev mode
pnpm --filter @orion/app-desktop tauri build   # Production build
pnpm --filter @orion/shared build              # Build shared package

# Verify changes (run before commits)
pnpm build && pnpm lint && pnpm typecheck
```

## Tech Stack

**Frontend**: React 19, Vite, TailwindCSS 4, shadcn/ui, Zustand, React Router 7
**Backend**: Rust, Tauri v2
**Shared**: TypeScript
**Testing**: Vitest (unit), Playwright (E2E)

## UI Components (shadcn/ui)

**IMPORTANT**: This project uses **shadcn/ui** components with TailwindCSS 4. Always use existing components from `@/components/ui/` instead of creating custom ones or installing other UI libraries.

### Key Components

| Component | Usage |
|-----------|-------|
| `Button` | Buttons with variants: `default`, `outline`, `ghost`, `destructive` |
| `ContextMenu` | Right-click context menus for file operations |
| `Dialog`, `AlertDialog` | Modals and confirmations |
| `Input` | Text inputs (address bar, search, rename) |
| `ScrollArea` | Scrollable file lists and panels |
| `Separator` | Visual dividers |
| `Tooltip` | Hover tooltips |
| `DropdownMenu` | Action menus, view options |
| `Tabs` | Tab bar for open locations |
| `ResizablePanel` | Sidebar, preview panel, dual-pane resizing |
| `Skeleton` | Loading placeholders |

### Styling Patterns

- Icons: Lucide with `size-4` (normal) or `size-3.5` (compact)
- Text: `text-xs` for file metadata, `text-sm` for file names
- File list rows: compact, `h-7` or `h-8` for dense lists
- Use `cn()` utility for conditional class merging

## Tauri IPC Pattern

All filesystem operations go through Tauri commands (Rust → TypeScript).

**Rust command:**
```rust
#[tauri::command]
async fn read_directory(path: String) -> Result<Vec<FileEntry>, String> {
    // filesystem logic
}
```

**TypeScript invocation:**
```typescript
import { invoke } from "@tauri-apps/api/core";

const entries = await invoke<FileEntry[]>("read_directory", { path });
```

**Wrapper pattern (preferred):**
```typescript
// lib/tauri-commands.ts
export async function readDirectory(path: string): Promise<FileEntry[]> {
    return invoke<FileEntry[]>("read_directory", { path });
}
```

## State Management (Zustand)

```typescript
// stores/navigation-store.ts
import { create } from "zustand";

interface NavigationState {
    currentPath: string;
    history: string[];
    historyIndex: number;
    navigate: (path: string) => void;
    goBack: () => void;
    goForward: () => void;
}

export const useNavigationStore = create<NavigationState>((set, get) => ({
    currentPath: "/",
    history: ["/"],
    historyIndex: 0,
    navigate: (path) => { /* ... */ },
    goBack: () => { /* ... */ },
    goForward: () => { /* ... */ },
}));
```

## Code Conventions

**IMPORTANT**: Always ask clarifying questions before writing code. Confirm requirements, edge cases, and approach with the user first.

- ES modules (import/export), async/await, 4-space indentation
- Conventional commits: `feat:`, `fix:`, `chore:`, `refactor:`
- Rust: follow clippy lints, use `Result<T, E>` for error handling
- TypeScript: strict mode, no `any` unless absolutely necessary
- React component reuse: extract components used 2+ times to `@/components/`
- File naming: kebab-case for files, PascalCase for components
- Tauri commands: snake_case in Rust, camelCase wrappers in TypeScript

## Specialized Agents

Use the following specialized agents (via Agent tool) for domain-specific work:

| Work Type | Agent | Use For |
|-----------|-------|---------|
| **Orchestration** | `orchestrator` | Full feature/bugfix lifecycle coordination |
| **Frontend** | `frontend-specialist` | React components, styling, state management |
| **Tauri/Rust** | `tauri-rust-specialist` | Rust commands, filesystem ops, platform code |
| **Security** | `security-auditor` | Security review of code changes |
| **Validation** | `validation-gates` | Run tests, lint, typecheck |
| **Challenge** | `devils-advocate` | Challenge plans and architecture decisions |
| **Requirements** | `requirement-analyst` | Gather and analyze requirements |
| **Documentation** | `documentation-manager` | Update docs when code changes |

## Performance Targets

- Directory listing: < 100ms for 10K files
- UI: 60fps scrolling through large file lists
- Startup: < 500ms
- File list: virtualized rendering (handle 100K+ items)

## Security Rules

- NEVER put API keys, passwords, tokens, or secrets in code files
- Follow OS-level permission models on all platforms
- Respect filesystem permission boundaries
- No telemetry without opt-in

## Documentation Lookup

**IMPORTANT**: Always use Context7 MCP to fetch up-to-date documentation before implementing features:

- **Tauri v2** — Commands, events, plugins, window management
- **React 19** — Hooks, patterns, concurrent features
- **TailwindCSS 4** — Utility classes, configuration
- **Zustand** — State management patterns
- **React Router 7** — Routing, navigation

Use `mcp__context7__resolve-library-id` then `mcp__context7__get-library-docs` to fetch current docs.

## Key Files

- Tauri entry: `packages/app-desktop/src-tauri/src/main.rs`
- Tauri config: `packages/app-desktop/src-tauri/tauri.conf.json`
- Frontend root: `packages/app-desktop/src/App.tsx`
- Tauri IPC wrappers: `packages/app-desktop/src/lib/tauri-commands.ts`
- Navigation store: `packages/app-desktop/src/stores/navigation-store.ts`
- Shared types: `packages/shared/src/types/`
