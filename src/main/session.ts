import { app } from 'electron'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { SessionData } from '@shared/types'

function sessionPath(): string {
  return join(app.getPath('userData'), 'session.json')
}

export function loadSessionFile(): SessionData | null {
  try {
    const raw = JSON.parse(readFileSync(sessionPath(), 'utf-8')) as SessionData
    if (!raw || !Array.isArray(raw.files)) return null
    return {
      files: raw.files.filter((file) => file && typeof file.path === 'string'),
      activePath: typeof raw.activePath === 'string' ? raw.activePath : undefined
    }
  } catch {
    return null
  }
}

export function saveSessionFile(data: SessionData): void {
  try {
    const target = sessionPath()
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, JSON.stringify(data, null, 2), 'utf-8')
  } catch {
    // Session persistence is best-effort.
  }
}
