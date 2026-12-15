import type { EditorView } from '@codemirror/view'
import { setSearchHighlights } from '../editor/highlightMatches'
import {
  collectDocumentMatches,
  collectMatches,
  findNextIn,
  findPreviousIn,
  replaceAllIn,
  replaceNextIn
} from '../editor/searchCore'
import { getCurrentView } from '../editor/viewRegistry'
import { useSearchStore } from '../store/searchStore'
import { useDocumentSearchStore } from '../store/documentSearchStore'
import { useEditorStore } from '../store/editorStore'
import type { SearchTerms } from '../store/searchStore'

export type FindOutcome = 'ok' | 'none' | 'invalid' | 'empty'

export interface FindResult {
  outcome: FindOutcome
  count?: number
  truncated?: boolean
}

function currentTerms(): SearchTerms {
  return useSearchStore.getState().terms
}

function highlightAll(view: EditorView, terms: SearchTerms): { count: number; truncated: boolean } {
  const result = collectMatches(view.state, terms, 3000)
  view.dispatch({ effects: setSearchHighlights.of(result.ranges) })
  return { count: result.count, truncated: result.truncated }
}

export function clearSearchHighlights(): void {
  const view = getCurrentView()
  if (view) view.dispatch({ effects: setSearchHighlights.of([]) })
}

export function findNextCurrentDoc(): FindResult {
  const view = getCurrentView()
  if (!view) return { outcome: 'none' }
  const terms = currentTerms()
  if (!terms.query) return { outcome: 'empty' }

  const outcome = findNextIn(view, terms)
  if (outcome !== 'ok') return { outcome }
  const highlighted = highlightAll(view, terms)
  return { outcome, count: highlighted.count, truncated: highlighted.truncated }
}

export function findPreviousCurrentDoc(): FindResult {
  const view = getCurrentView()
  if (!view) return { outcome: 'none' }
  const terms = currentTerms()
  if (!terms.query) return { outcome: 'empty' }

  const outcome = findPreviousIn(view, terms)
  if (outcome !== 'ok') return { outcome }
  const highlighted = highlightAll(view, terms)
  return { outcome, count: highlighted.count, truncated: highlighted.truncated }
}

export function findAllCurrentDoc(): FindResult {
  const view = getCurrentView()
  if (!view) return { outcome: 'none' }
  const terms = currentTerms()
  if (!terms.query) return { outcome: 'empty' }

  const result = collectDocumentMatches(view.state, terms, 5000)
  view.dispatch({
    effects: setSearchHighlights.of(
      result.matches.slice(0, 3000).map((match) => ({ from: match.from, to: match.to }))
    )
  })

  const editor = useEditorStore.getState()
  const active = editor.tabs.find((tab) => tab.id === editor.activeId)
  if (active) {
    useDocumentSearchStore.getState().show({
      tabId: active.id,
      fileName: active.fileName,
      query: terms.query,
      matches: result.matches,
      truncated: result.truncated
    })
    useSearchStore.getState().setPanelOpen(false)
  }

  return { outcome: 'ok', count: result.count, truncated: result.truncated }
}

export function replaceCurrentDoc(): FindResult {
  const view = getCurrentView()
  if (!view) return { outcome: 'none' }
  const terms = currentTerms()
  if (!terms.query) return { outcome: 'empty' }

  const replaced = replaceNextIn(view, terms)
  if (!replaced) return { outcome: 'none' }
  const highlighted = highlightAll(view, terms)
  return { outcome: 'ok', count: highlighted.count, truncated: highlighted.truncated }
}

export function replaceAllCurrentDoc(): FindResult {
  const view = getCurrentView()
  if (!view) return { outcome: 'none' }
  const terms = currentTerms()
  if (!terms.query) return { outcome: 'empty' }

  const before = collectMatches(view.state, terms, 100000)
  if (before.count === 0) return { outcome: 'none', count: 0 }
  replaceAllIn(view, terms)
  view.dispatch({ effects: setSearchHighlights.of([]) })
  return { outcome: 'ok', count: before.count }
}
