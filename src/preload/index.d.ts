import type { OpenNoteApi } from '@shared/types'

declare global {
  interface Window {
    api: OpenNoteApi
  }
}

export {}
