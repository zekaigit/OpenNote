import type { SearchMatch } from '@shared/types'
import { dirname } from '@shared/paths'
import { useEditorStore } from '../store/editorStore'
import { useSearchStore } from '../store/searchStore'
import { useDocumentSearchStore } from '../store/documentSearchStore'
import { changeSettings, openPath } from './documentController'

export async function startFindInFiles(): Promise<void> {
  const store = useSearchStore.getState()
  const terms = store.terms
  const options = store.fileOptions

  if (!terms.query) return
  if (!options.directory) {
    store.setError('请先选择要搜索的目录')
    return
  }

  const settings = useEditorStore.getState().settings
  useDocumentSearchStore.getState().close()
  store.begin(terms.query)
  store.setPanelOpen(true)
  store.setError(null)

  try {
    const jobId = await window.api.searchInFiles({
      query: terms.query,
      directory: options.directory,
      mask: options.mask,
      subdirectories: options.subdirectories,
      caseSensitive: terms.caseSensitive,
      wholeWord: terms.wholeWord,
      regex: terms.regex,
      maxResults: options.maxResults,
      maxFileSizeMB: options.maxFileSizeMB,
      excludeDirs: settings?.excludeDirs ?? []
    })
    useSearchStore.getState().setJobId(jobId)
  } catch (error) {
    useSearchStore
      .getState()
      .setError(error instanceof Error ? error.message : String(error))
    return
  }

  if (settings) {
    const history = [terms.query, ...settings.findInFilesHistory]
    void changeSettings({
      lastFindDirectory: options.directory,
      findInFilesHistory: history.slice(0, 20)
    })
  }
}

export async function cancelFindInFiles(): Promise<void> {
  const { jobId } = useSearchStore.getState()
  if (jobId) await window.api.cancelSearch(jobId)
  useSearchStore.getState().setRunning(false)
}

export function initializeSearchDirectory(): void {
  const store = useSearchStore.getState()
  if (store.fileOptions.directory) return

  const { tabs, activeId, settings } = useEditorStore.getState()
  const active = tabs.find((tab) => tab.id === activeId)
  const directory = active?.filePath
    ? dirname(active.filePath)
    : settings?.lastFindDirectory ?? ''

  if (directory) store.setFileOptions({ directory })
}

export async function openSearchResult(match: SearchMatch): Promise<void> {
  await openPath(match.file, {
    reveal: { line: match.line, column: match.column, length: match.matchLength }
  })
}
