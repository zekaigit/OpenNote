import { unwatchFile, watchFile } from 'node:fs'
import type { WebContents } from 'electron'
import type { ExternalChangeEvent, WatchedFile } from '@shared/types'

const CHANGE_DEBOUNCE_MS = 350

export class FileWatcher {
  private readonly webContents: WebContents
  private readonly paths = new Set<string>()
  private readonly mtimes = new Map<string, number>()
  private readonly timers = new Map<string, NodeJS.Timeout>()

  constructor(webContents: WebContents) {
    this.webContents = webContents
  }

  setFiles(files: WatchedFile[]): void {
    const next = new Set(files.map((file) => file.path))
    for (const path of [...this.paths]) {
      if (!next.has(path)) this.remove(path)
    }
    for (const file of files) {
      this.mtimes.set(file.path, file.mtimeMs)
      if (!this.paths.has(file.path)) this.add(file.path)
    }
  }

  noteMtime(filePath: string, mtimeMs: number): void {
    this.mtimes.set(filePath, mtimeMs)
  }

  private add(filePath: string): void {
    this.paths.add(filePath)
    watchFile(
      filePath,
      { interval: 1000, persistent: false },
      (current, previous) => this.onChange(filePath, current.mtimeMs, previous.mtimeMs)
    )
  }

  private remove(filePath: string): void {
    this.paths.delete(filePath)
    this.mtimes.delete(filePath)
    unwatchFile(filePath)
    const timer = this.timers.get(filePath)
    if (timer) clearTimeout(timer)
    this.timers.delete(filePath)
  }

  private onChange(filePath: string, mtimeMs: number, previousMtimeMs: number): void {
    if (!this.paths.has(filePath)) return
    if (mtimeMs === previousMtimeMs) return

    const known = this.mtimes.get(filePath)
    if (known !== undefined && Math.abs(mtimeMs - known) < 1) return

    this.mtimes.set(filePath, mtimeMs)
    const existing = this.timers.get(filePath)
    if (existing) clearTimeout(existing)

    const timer = setTimeout(() => {
      this.timers.delete(filePath)
      if (this.webContents.isDestroyed()) return
      const event: ExternalChangeEvent = { path: filePath, mtimeMs }
      this.webContents.send('file:externalChange', event)
    }, CHANGE_DEBOUNCE_MS)
    this.timers.set(filePath, timer)
  }

  dispose(): void {
    for (const path of [...this.paths]) this.remove(path)
  }
}
