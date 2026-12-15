import { app } from 'electron'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { Settings } from '@shared/types'

const DEFAULT_SETTINGS: Settings = {
  theme: 'light',
  fontFamily: 'Consolas, "Cascadia Mono", "Microsoft YaHei", monospace',
  fontSize: 14,
  tabSize: 4,
  insertSpaces: true,
  wordWrap: false,
  wrapInPreview: true,
  syncScroll: true,
  markdownOutlineOpen: true,
  markdownReadingStyle: 'github',
  showLineNumbers: true,
  showFoldGutter: true,
  highlightActiveLine: true,
  previewRatio: 0.45,
  resultsPanelHeight: 264,
  autoDetectEncoding: true,
  defaultEncoding: 'utf-8',
  defaultEol: 'auto',
  restoreSession: true,
  recentFiles: [],
  maxRecentFiles: 10,
  largeFileWarnMB: 10,
  largeFileReadonlyMB: 50,
  largeFilePreviewMB: 100,
  findHistory: [],
  findInFilesHistory: [],
  excludeDirs: ['.git', '.svn', '.hg', 'node_modules', 'build', 'dist', 'out', 'target', 'vendor'],
  lastFindDirectory: ''
}

let cached: Settings | null = null
let saveTimer: NodeJS.Timeout | null = null

function settingsPath(): string {
  return join(app.getPath('userData'), 'settings.json')
}

export function loadSettings(): Settings {
  if (cached) return cached
  try {
    const raw = JSON.parse(readFileSync(settingsPath(), 'utf-8')) as Partial<Settings>
    cached = {
      ...DEFAULT_SETTINGS,
      ...raw,
      recentFiles: Array.isArray(raw.recentFiles) ? raw.recentFiles.filter((p) => typeof p === 'string') : [],
      findHistory: Array.isArray(raw.findHistory) ? raw.findHistory : [],
      findInFilesHistory: Array.isArray(raw.findInFilesHistory) ? raw.findInFilesHistory : [],
      excludeDirs: Array.isArray(raw.excludeDirs) ? raw.excludeDirs : DEFAULT_SETTINGS.excludeDirs
    }
  } catch {
    cached = { ...DEFAULT_SETTINGS }
  }
  return cached
}

export function getSettings(): Settings {
  return loadSettings()
}

export function updateSettings(patch: Partial<Settings>): Settings {
  const current = loadSettings()
  const next: Settings = { ...current, ...patch }
  if (Array.isArray(next.recentFiles)) {
    next.recentFiles = dedupe(next.recentFiles).slice(0, Math.max(1, next.maxRecentFiles))
  }
  if (Array.isArray(next.findHistory)) {
    next.findHistory = dedupe(next.findHistory).slice(0, 30)
  }
  if (Array.isArray(next.findInFilesHistory)) {
    next.findInFilesHistory = dedupe(next.findInFilesHistory).slice(0, 20)
  }
  cached = next
  scheduleSave()
  return next
}

function dedupe(values: string[]): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const value of values) {
    const key = value.toLowerCase()
    if (!value || seen.has(key)) continue
    seen.add(key)
    result.push(value)
  }
  return result
}

export function addRecentFile(filePath: string): Settings {
  const current = loadSettings()
  return updateSettings({
    recentFiles: [filePath, ...current.recentFiles.filter((p) => p.toLowerCase() !== filePath.toLowerCase())]
  })
}

export function clearRecentFiles(): Settings {
  return updateSettings({ recentFiles: [] })
}

function scheduleSave(): void {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(flushSettings, 250)
}

export function flushSettings(): void {
  if (!cached) return
  if (saveTimer) {
    clearTimeout(saveTimer)
    saveTimer = null
  }
  try {
    const target = settingsPath()
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, JSON.stringify(cached, null, 2), 'utf-8')
  } catch {
    // Settings are best-effort; never crash the editor because of them.
  }
}
