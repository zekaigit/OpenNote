import { shallow } from 'zustand/shallow'
import type { UiState } from '@shared/types'
import { useEditorStore } from '../store/editorStore'
import { saveSession } from '../session'

let initialized = false

export function initializeUiSync(): void {
  if (initialized) return
  initialized = true

  useEditorStore.subscribe(
    (state) => ({
      tabs: state.tabs,
      activeId: state.activeId,
      settings: state.settings,
      previewOpen: state.previewOpen
    }),
    () => syncUiState(),
    { equalityFn: shallow, fireImmediately: true }
  )
}

function syncUiState(): void {
  const { tabs, activeId, settings, previewOpen } = useEditorStore.getState()
  if (!settings) return

  const active = tabs.find((tab) => tab.id === activeId)
  const uiState: UiState = {
    hasTab: !!active,
    fileName: active?.fileName ?? null,
    filePath: active?.filePath ?? null,
    dirty: active?.dirty ?? false,
    encoding: active?.encoding ?? settings.defaultEncoding,
    hasBOM: active?.hasBOM ?? false,
    eol: active?.eol ?? 'CRLF',
    languageId: active?.languageId ?? 'plaintext',
    wordWrap: settings.wordWrap,
    showLineNumbers: settings.showLineNumbers,
    showFoldGutter: settings.showFoldGutter,
    readOnly: active?.readOnly ?? false,
    previewOpen
  }

  void window.api.setUiState(uiState)
  void window.api.setWatchedFiles(
    tabs
      .filter((tab) => !!tab.filePath && !tab.truncated)
      .map((tab) => ({ path: tab.filePath as string, mtimeMs: tab.mtimeMs }))
  )
  saveSession()
}
