import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'
import type { SearchDoneEvent, SearchMatch } from '@shared/types'

export interface SearchTerms {
  query: string
  replace: string
  caseSensitive: boolean
  wholeWord: boolean
  regex: boolean
}

export interface FindInFilesOptionsState {
  directory: string
  mask: string
  subdirectories: boolean
  maxResults: number
  maxFileSizeMB: number
}

interface SearchStore {
  terms: SearchTerms
  fileOptions: FindInFilesOptionsState
  panelOpen: boolean
  running: boolean
  jobId: string | null
  lastQuery: string
  results: SearchMatch[]
  filesScanned: number
  totalMatches: number
  truncated: boolean
  cancelled: boolean
  error: string | null

  setTerms: (patch: Partial<SearchTerms>) => void
  setFileOptions: (patch: Partial<FindInFilesOptionsState>) => void
  setPanelOpen: (open: boolean) => void
  setRunning: (running: boolean) => void
  begin: (query: string) => void
  setJobId: (jobId: string | null) => void
  appendBatch: (matches: SearchMatch[], filesScanned: number, totalMatches: number, truncated: boolean) => void
  finish: (event: SearchDoneEvent) => void
  setError: (error: string | null) => void
  clearResults: () => void
}

export const useSearchStore = create<SearchStore>()(
  subscribeWithSelector((set) => ({
    terms: {
      query: '',
      replace: '',
      caseSensitive: false,
      wholeWord: false,
      regex: false
    },
    fileOptions: {
      directory: '',
      mask: '*.*',
      subdirectories: true,
      maxResults: 10000,
      maxFileSizeMB: 20
    },
    panelOpen: false,
    running: false,
    jobId: null,
    lastQuery: '',
    results: [],
    filesScanned: 0,
    totalMatches: 0,
    truncated: false,
    cancelled: false,
    error: null,

    setTerms: (patch) => set((state) => ({ terms: { ...state.terms, ...patch } })),
    setFileOptions: (patch) =>
      set((state) => ({ fileOptions: { ...state.fileOptions, ...patch } })),
    setPanelOpen: (open) => set({ panelOpen: open }),
    setRunning: (running) => set({ running }),
    begin: (query) =>
      set({
        running: true,
        lastQuery: query,
        results: [],
        filesScanned: 0,
        totalMatches: 0,
        truncated: false,
        cancelled: false,
        error: null
      }),
    setJobId: (jobId) => set({ jobId }),
    appendBatch: (matches, filesScanned, totalMatches, truncated) =>
      set((state) => ({
        results: state.results.concat(matches),
        filesScanned,
        totalMatches,
        truncated
      })),
    finish: (event) =>
      set({
        running: false,
        jobId: null,
        filesScanned: event.filesScanned,
        totalMatches: event.totalMatches,
        truncated: event.truncated,
        cancelled: event.cancelled,
        error: event.error ?? null
      }),
    setError: (error) => set({ error, running: false, jobId: null }),
    clearResults: () =>
      set({
        results: [],
        filesScanned: 0,
        totalMatches: 0,
        truncated: false,
        cancelled: false,
        error: null
      })
  }))
)
