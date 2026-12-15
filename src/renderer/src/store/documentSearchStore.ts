import { create } from 'zustand'
import type { DocumentMatch } from '../editor/searchCore'

interface DocumentSearchState {
  open: boolean
  tabId: string | null
  fileName: string
  query: string
  matches: DocumentMatch[]
  truncated: boolean
  stale: boolean

  show: (data: {
    tabId: string
    fileName: string
    query: string
    matches: DocumentMatch[]
    truncated: boolean
  }) => void
  close: () => void
  markStale: () => void
}

export const useDocumentSearchStore = create<DocumentSearchState>((set) => ({
  open: false,
  tabId: null,
  fileName: '',
  query: '',
  matches: [],
  truncated: false,
  stale: false,

  show: (data) =>
    set({
      open: true,
      tabId: data.tabId,
      fileName: data.fileName,
      query: data.query,
      matches: data.matches,
      truncated: data.truncated,
      stale: false
    }),
  close: () =>
    set({
      open: false,
      tabId: null,
      fileName: '',
      query: '',
      matches: [],
      truncated: false,
      stale: false
    }),
  markStale: () => set((state) => (state.open ? { stale: true } : state))
}))
