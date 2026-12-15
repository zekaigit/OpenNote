# Changelog

All notable changes to OpenNote are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- Markdown outlines now open by default and remain open until toggled off, with the preference persisted across sessions.

## [0.6.2] - 2026-12-15

### Added

- Added a `v*` tag-triggered Windows release workflow that builds and drafts GitHub Releases.
- Added bundled OpenNote and third-party license notices to Windows distributions.
- Added GitHub Actions Windows CI for typechecking, unit tests, and Electron E2E tests.

### Changed

- Reworked the project introduction and README for the open-source GitHub release.
- Regenerated the npm lockfile against the official npm registry.
- Markdown tabs now open the preview pane by default when they become active.
- Windows packages now include only Simplified Chinese and English Chromium locales.
- The release build now cleans previous artifacts and produces only the x64 NSIS installer.

### Fixed

- File-open requests are now serialized so rapidly opening multiple files activates them in request order.
- The Windows installer now registers Markdown, text/log, C/C++, Shell, and Python file associations, and running instances open files forwarded from new launches.

## [0.6.1] - 2026-12-14

### Fixed

- OpenNote now starts maximized by default, including for existing settings that never recorded a window state.
- The maximized state is saved on close and restored on the next launch; manually unmaximizing keeps the normal window bounds next time.

## [0.6.0] - 2026-12-14

### Added

- A third “护眼（豆沙绿）” theme with a warm green paper background, coordinated chrome, editor colors, syntax highlighting and Markdown preview palettes.
- Dedicated eye-care preview colors for the GitHub, book and magazine reading styles.

### Changed

- The dark theme is now a deeper graphite blue-black with a coordinated editor background, gutters, selection, preview body and native window background.
- The preview pane and iframe use the active theme background instead of white, removing the white flash while switching themes or waiting for a preview refresh.

## [0.5.0] - 2026-12-14

### Added

- Bidirectional synchronized scrolling between the Markdown source editor and the reading preview.
- Preview blocks now carry their Markdown source line, so headings, paragraphs, lists, tables and code blocks line up with the editor instead of relying only on scroll percentages.
- A “同步” toggle in the preview header and a “Markdown 源码与预览同步滚动” option in Preferences; enabled by default and persisted.

### Fixed

- Synchronization ignores the scroll events produced by its own programmatic scrolling, including when the window is backgrounded and animation frames are throttled.

## [0.4.2] - 2026-12-14

### Fixed

- Removed the transient `pointer-events: none` rule on the Markdown preview iframe during splitter resizing, so a leftover resize state can never make the preview unscrollable or unclickable.
- Splitter dragging now relies solely on pointer capture and was verified while dragging across the preview iframe in both directions.

## [0.4.1] - 2026-12-14

### Fixed

- The Markdown preview could stop responding to mouse wheel/scrollbar after dragging the editor/preview splitter because the resizing state was not cleared reliably.
- Splitter cleanup now also runs on pointer-cancel/lost-pointer-capture for both the preview splitter and the bottom results dock.

## [0.4.0] - 2026-12-14

### Added

- The bottom results dock for Find All and Find in Files can be resized by dragging its top edge.
- Arrow keys resize the results dock and double-clicking the handle restores the default height.
- The results panel height is persisted across sessions.

## [0.3.0] - 2026-12-14

### Added

- A bottom results panel for Find All in the current document, listing every match with line, column and highlighted line text.
- Clicking a document result jumps to and selects the exact match.
- Find All results can be refreshed; the panel marks results stale after the document changes.
- Current-document results and Find in Files results are mutually exclusive in the same bottom dock.

## [0.2.1] - 2026-12-14

### Added

- The find/replace dialog can be dragged by its header and remembers its position across sessions.
- Double-clicking the drag handle resets the find dialog to its default position.
- Selected single-line text is prefilled into the find box when opening Find, Replace or Find in Files.

### Changed

- Find, Replace and Find in Files share the selected-text prefill behavior.

## [0.2.0] - 2026-12-14

### Added

- Three Markdown reading styles: GitHub technical, Book long-form and Magazine editorial.
- Reading style selector in the Markdown preview header and in Preferences, persisted across sessions.
- Book style uses a serif Chinese stack, 18px body, 1.95 line-height, 2em first-line indent and a 760px measure.
- Magazine style uses a 19px serif body, sans-serif headings, accent rules and a 780px measure.
- GitHub style keeps the compact 15px/1.75 technical documentation layout.

### Changed

- Markdown preview typography is now token-driven and adapts each reading style to light and dark themes.

## [0.1.0] - 2026-12-14

### Added

- Electron + CodeMirror 6 desktop editor with tabs, recent files, session restore and external-change detection.
- File open/save/save-as with atomic writes, drag-and-drop and unsaved-change prompts.
- Syntax highlighting for C/C++, Markdown, plain text, JavaScript/TypeScript, JSON, HTML/CSS, Python, Java, XML, SQL, YAML, Shell and INI/Properties.
- Encoding detection and conversion: UTF-8/UTF-8 BOM, UTF-16/32, GBK/GB18030, Big5, Shift-JIS, EUC-KR, Windows-1252, ISO-8859-1; BOM and EOL conversion.
- Current-document find/replace with regex, case, whole-word, wrap, match highlighting and counts.
- Find in files with directory, masks, subdirectories, regex options and jump-to-result panel.
- Markdown preview with GFM tables, task lists, footnotes, heading anchors, outline navigation, code highlighting, code copy and light/dark themes.
- Markdown toolbar and shortcuts for common formatting; selected-text context menu with formatting, 7 text colors, highlight and copy.
- Clipboard image paste saved to a sibling `assets/` directory; relative image rendering in preview.
- HTML syntax support with tag auto-close, sandboxed preview, local relative assets and open-in-browser.
- Resizable editor/preview splitter with optional auto-wrap in preview mode.
- Settings dialog, light/dark themes, zoom, status bar and large-file degradation.
- NSIS installer and portable zip packaging via electron-builder.
- Vitest unit tests and Playwright Electron end-to-end tests.

### Notes

- Installer is unsigned. Windows SmartScreen may warn.
- Preview blocks scripts and remote resources; use the browser action for full HTML fidelity.
- Math, Mermaid, scroll sync and HTML/PDF export are planned for later releases.
