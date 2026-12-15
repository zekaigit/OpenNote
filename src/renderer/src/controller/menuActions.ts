import type { EncodingId, EolId, MenuAction } from '@shared/types'
import { useEditorStore } from '../store/editorStore'
import { useSearchStore } from '../store/searchStore'
import {
  applyLanguage,
  autoDetectLanguage,
  changeSettings,
  closeAllTabs,
  closeOtherTabs,
  closeTab,
  convertEncoding,
  createUntitledTab,
  handleRequestClose,
  openActiveInBrowser,
  openFileDialog,
  openPath,
  reopenWithEncoding,
  saveActiveTab,
  setEol,
  toggleUtf8BOM
} from './documentController'
import { findNextCurrentDoc, findPreviousCurrentDoc } from './searchActions'
import {
  getCurrentView,
  runDeleteLine,
  runDuplicateLine,
  runMoveLineDown,
  runMoveLineUp,
  runRedo,
  runSelectAll,
  runUndo
} from '../editor/viewRegistry'

export interface MenuUiActions {
  openFind: (tab: 'find' | 'replace' | 'files') => void
  openGoto: () => void
  openSettings: () => void
  openShortcuts: () => void
  openAbout: () => void
}

function clampFontSize(size: number): number {
  return Math.max(8, Math.min(40, size))
}

function selectedTextForFind(): string | null {
  const active = document.activeElement as HTMLElement | null
  if (active && ['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName)) return null

  const view = getCurrentView()
  if (!view) return null
  const { from, to } = view.state.selection.main
  if (from === to) return null

  const text = view.state.sliceDoc(from, to).trim()
  if (!text || text.length > 200 || text.includes('\n')) return null
  return text
}

function prefillFindQuery(): void {
  const selected = selectedTextForFind()
  if (selected) useSearchStore.getState().setTerms({ query: selected })
}

export function handleMenuAction(action: MenuAction, ui: MenuUiActions): void {
  const store = useEditorStore.getState()
  const active = store.tabs.find((tab) => tab.id === store.activeId)
  const settings = store.settings

  switch (action.id) {
    case 'file:new':
      createUntitledTab()
      break
    case 'file:open':
      void openFileDialog()
      break
    case 'file:openPath':
      if (action.arg) void openPath(action.arg)
      break
    case 'file:save':
      void saveActiveTab()
      break
    case 'file:saveAs':
      void saveActiveTab(true)
      break
    case 'file:close':
      if (active) void closeTab(active.id)
      break
    case 'file:closeOthers':
      if (active) void closeOtherTabs(active.id)
      break
    case 'file:closeAll':
      void closeAllTabs()
      break
    case 'file:clearRecent':
      void window.api
        .clearRecentFiles()
        .then((next) => useEditorStore.getState().setSettings(next))
      break
    case 'file:quit':
      void handleRequestClose()
      break

    case 'edit:undo':
      runUndo()
      break
    case 'edit:redo':
      runRedo()
      break
    case 'edit:selectAll':
      runSelectAll()
      break
    case 'edit:duplicateLine':
      runDuplicateLine()
      break
    case 'edit:deleteLine':
      runDeleteLine()
      break
    case 'edit:moveLineUp':
      runMoveLineUp()
      break
    case 'edit:moveLineDown':
      runMoveLineDown()
      break

    case 'search:find':
      prefillFindQuery()
      ui.openFind('find')
      break
    case 'search:replace':
      prefillFindQuery()
      ui.openFind('replace')
      break
    case 'search:findNext':
      if (!useSearchStore.getState().terms.query) ui.openFind('find')
      else findNextCurrentDoc()
      break
    case 'search:findPrevious':
      if (!useSearchStore.getState().terms.query) ui.openFind('find')
      else findPreviousCurrentDoc()
      break
    case 'search:goto':
      ui.openGoto()
      break
    case 'search:findInFiles':
      prefillFindQuery()
      ui.openFind('files')
      break

    case 'view:toggleWrap':
      if (settings) void changeSettings({ wordWrap: !settings.wordWrap })
      break
    case 'view:toggleLineNumbers':
      if (settings) void changeSettings({ showLineNumbers: !settings.showLineNumbers })
      break
    case 'view:toggleFold':
      if (settings) void changeSettings({ showFoldGutter: !settings.showFoldGutter })
      break
    case 'view:zoomIn':
      if (settings) void changeSettings({ fontSize: clampFontSize(settings.fontSize + 1) })
      break
    case 'view:zoomOut':
      if (settings) void changeSettings({ fontSize: clampFontSize(settings.fontSize - 1) })
      break
    case 'view:zoomReset':
      void changeSettings({ fontSize: 14 })
      break
    case 'view:toggleFullScreen':
      break
    case 'view:togglePreview': {
      const previewTab = store.tabs.find((tab) => tab.id === store.activeId)
      if (previewTab?.languageId === 'html' || previewTab?.languageId === 'markdown') {
        store.setPreviewOpen(!store.previewOpen)
      }
      break
    }
    case 'view:openInBrowser':
      void openActiveInBrowser()
      break

    case 'encoding:reopen':
      if (active && action.arg) void reopenWithEncoding(active.id, action.arg as EncodingId)
      break
    case 'encoding:convert':
      if (active && action.arg) convertEncoding(active.id, action.arg as EncodingId)
      break
    case 'encoding:toggleBOM':
      if (active) toggleUtf8BOM(active.id)
      break
    case 'eol:set':
      if (active && action.arg) setEol(active.id, action.arg as EolId)
      break

    case 'language:set':
      if (active && action.arg) applyLanguage(active.id, action.arg)
      break
    case 'language:auto':
      if (active) autoDetectLanguage(active.id)
      break

    case 'settings:open':
      ui.openSettings()
      break
    case 'help:shortcuts':
      ui.openShortcuts()
      break
    case 'help:about':
      ui.openAbout()
      break
  }
}
