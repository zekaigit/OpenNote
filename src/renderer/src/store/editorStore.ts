import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'
import type { EncodingId, EolId, Settings } from '@shared/types'

export interface TabInfo {
  id: string
  filePath: string | null
  fileName: string
  encoding: EncodingId
  hasBOM: boolean
  eol: EolId
  mixedEol: boolean
  languageId: string
  dirty: boolean
  readOnly: boolean
  largeMode: boolean
  mtimeMs: number
  size: number
  truncated?: number
}

export interface CursorInfo {
  line: number
  column: number
  selectionLength: number
  length: number
}

function previewOpenForTab(tab: TabInfo | undefined, current: boolean): boolean {
  return tab?.languageId === 'markdown' ? true : current
}

interface EditorStore {
  tabs: TabInfo[]
  activeId: string | null
  settings: Settings | null
  cursor: CursorInfo
  previewOpen: boolean

  setSettings: (settings: Settings) => void
  setPreviewOpen: (open: boolean) => void
  addTab: (tab: TabInfo) => void
  removeTab: (id: string) => void
  setActive: (id: string | null) => void
  updateTab: (id: string, patch: Partial<TabInfo>) => void
  setCursor: (cursor: CursorInfo) => void
}

export const useEditorStore = create<EditorStore>()(
  subscribeWithSelector((set) => ({
    tabs: [],
    activeId: null,
    settings: null,
    cursor: { line: 1, column: 1, selectionLength: 0, length: 0 },
    previewOpen: false,

    setSettings: (settings) => set({ settings }),
    setPreviewOpen: (previewOpen) => set({ previewOpen }),

    addTab: (tab) =>
      set((state) => ({
        tabs: [...state.tabs, tab],
        activeId: tab.id,
        previewOpen: previewOpenForTab(tab, state.previewOpen)
      })),

    removeTab: (id) =>
      set((state) => {
        const index = state.tabs.findIndex((tab) => tab.id === id)
        const tabs = state.tabs.filter((tab) => tab.id !== id)
        let activeId = state.activeId
        if (state.activeId === id) {
          activeId = tabs[Math.min(index, tabs.length - 1)]?.id ?? null
        }
        const active = tabs.find((tab) => tab.id === activeId)
        return {
          tabs,
          activeId,
          previewOpen:
            state.activeId === id ? previewOpenForTab(active, state.previewOpen) : state.previewOpen
        }
      }),

    setActive: (id) =>
      set((state) => {
        if (state.activeId === id) return {}
        const active = state.tabs.find((tab) => tab.id === id)
        return { activeId: id, previewOpen: previewOpenForTab(active, state.previewOpen) }
      }),

    updateTab: (id, patch) =>
      set((state) => {
        const tabs = state.tabs.map((tab) => (tab.id === id ? { ...tab, ...patch } : tab))
        const previewOpen =
          state.activeId === id && patch.languageId === 'markdown'
            ? true
            : state.previewOpen
        return { tabs, previewOpen }
      }),

    setCursor: (cursor) => set({ cursor })
  }))
)
