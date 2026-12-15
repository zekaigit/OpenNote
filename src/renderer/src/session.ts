import type { SessionData } from '@shared/types'
import { useEditorStore } from './store/editorStore'

export type { SessionData }

let frozen: SessionData | null = null
let saveTimer: ReturnType<typeof setTimeout> | null = null

function buildSessionData(): SessionData {
  const { tabs, activeId } = useEditorStore.getState()
  const active = tabs.find((tab) => tab.id === activeId)
  return {
    files: tabs.filter((tab) => !!tab.filePath).map((tab) => ({ path: tab.filePath as string })),
    activePath: active?.filePath ?? undefined
  }
}

export function saveSession(): void {
  const data = frozen ?? buildSessionData()
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    saveTimer = null
    void window.api.saveSession(data)
  }, 150)
}

export async function flushSession(): Promise<void> {
  const data = frozen ?? buildSessionData()
  if (saveTimer) {
    clearTimeout(saveTimer)
    saveTimer = null
  }
  try {
    await window.api.saveSession(data)
  } catch {
    // Session persistence is best-effort.
  }
}

/**
 * Capture the session right before the app closes its tabs. While frozen,
 * subsequent saveSession() calls write this snapshot instead of the
 * (temporarily emptied) tab list.
 */
export async function freezeSession(): Promise<void> {
  frozen = buildSessionData()
  await flushSession()
}

export function unfreezeSession(): void {
  frozen = null
  saveSession()
}

export async function loadSession(): Promise<SessionData | null> {
  try {
    return await window.api.getSession()
  } catch {
    return null
  }
}
