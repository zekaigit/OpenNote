# Repository Guidelines

## Project Structure & Module Organization

OpenNote is an Electron desktop editor.

- `src/main/`: Electron main process, menus, settings, file I/O, encoding, watchers, and IPC handlers.
- `src/preload/`: narrow `contextBridge` API exposed to the renderer.
- `src/shared/`: types and metadata shared across processes.
- `src/renderer/src/`: React UI, Zustand stores, CodeMirror integration, and preview rendering.
- `tests/unit/`: Vitest tests; `tests/e2e/`: Playwright Electron tests.
- `resources/`: icons and packaging assets.
- `scripts/`: maintenance scripts.

Use the `@shared/*` and `@renderer/*` aliases where configured. Treat `out/`, `release/`, `test-results/`, and `node_modules/` as generated.

## Build, Test, and Development Commands

Requires Node.js 20.19 or newer.

```bash
npm install          # Install dependencies
npm run dev          # Run the Electron app with HMR
npm run typecheck    # Type-check main/preload/shared and renderer projects
npm test             # Run Vitest unit tests once
npm run test:e2e     # Build, then run Playwright E2E tests
npm run build        # Build application files into out/
npm run clean:release # Clean previous release output
npm run dist         # Clean, then create the Windows NSIS package
```

## Coding Style & Naming Conventions

- Use two-space indentation, single quotes, and no semicolons in TypeScript/TSX.
- Keep TypeScript strict and avoid weakening shared contracts with `any`.
- Use `camelCase` for variables/functions, `PascalCase` for React components and exported types, and descriptive file names.
- Keep filesystem and operating-system work in the main process. Renderer code should call the preload bridge (`window.api`) and update IPC declarations alongside API changes.
- No linter/formatter is configured; run `npm run typecheck` before submitting changes.

## Testing Guidelines

Place unit tests in `tests/unit/*.test.ts` and Electron workflows in `tests/e2e/*.spec.ts`. Use focused `it(...)` or `test(...)` names. Filesystem tests must use temporary directories and clean them up. E2E tests should isolate user data with `OPENNOTE_USER_DATA` and suppress windows with `OPENNOTE_HIDE_WINDOW=1`. Add regression tests for bug fixes; no coverage threshold is enforced.

## Commit & Pull Request Guidelines

Follow the existing Conventional Commit style, for example `feat: add preview navigation`. Use a short imperative subject and add details when context is needed.

Keep pull requests focused. Include a behavior summary, tests run, linked issues when applicable, and screenshots or recordings for UI changes. Update `CHANGELOG.md` for user-facing changes and keep versions consistent with `package.json`.

## Security & Configuration

Preserve `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true`. Do not bypass the preload/IPC boundary. Preview features must block scripts and network resources; allow relative local assets.
