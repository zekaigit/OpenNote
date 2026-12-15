import type { EditorState } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'
import {
  SearchQuery,
  findNext,
  findPrevious,
  replaceAll,
  replaceNext,
  setSearchQuery
} from '@codemirror/search'
import type { SearchTerms } from '../store/searchStore'

export interface MatchRange {
  from: number
  to: number
}

export interface CollectResult {
  ranges: MatchRange[]
  count: number
  truncated: boolean
}

export interface DocumentMatch {
  from: number
  to: number
  line: number
  column: number
  lineText: string
  matchStart: number
  matchLength: number
}

export interface DocumentCollectResult {
  matches: DocumentMatch[]
  count: number
  truncated: boolean
}

export type FindOutcome = 'ok' | 'none' | 'invalid'

export function createSearchQuery(terms: SearchTerms): SearchQuery | null {
  if (!terms.query) return null
  const query = new SearchQuery({
    search: terms.query,
    caseSensitive: terms.caseSensitive,
    regexp: terms.regex,
    literal: !terms.regex,
    wholeWord: terms.wholeWord,
    replace: terms.replace
  })
  return query.valid ? query : null
}

export function collectDocumentMatches(
  state: EditorState,
  terms: SearchTerms,
  limit = 5000
): DocumentCollectResult {
  const query = createSearchQuery(terms)
  if (!query) return { matches: [], count: 0, truncated: false }

  const matches: DocumentMatch[] = []
  let truncated = false
  const cursor = query.getCursor(state)
  let next = cursor.next()

  while (!next.done) {
    if (matches.length >= limit) {
      truncated = true
      break
    }

    const { from, to } = next.value
    const line = state.doc.lineAt(from)
    const lineOffset = from - line.from
    const matchLength = Math.max(0, Math.min(to, line.to) - from)
    const snippetStart = Math.max(0, lineOffset - 100)
    const snippetEnd = Math.min(line.text.length, lineOffset + matchLength + 180)
    const prefix = snippetStart > 0 ? '…' : ''
    const suffix = snippetEnd < line.text.length ? '…' : ''
    matches.push({
      from,
      to,
      line: line.number,
      column: lineOffset + 1,
      lineText: prefix + line.text.slice(snippetStart, snippetEnd) + suffix,
      matchStart: (prefix ? 1 : 0) + (lineOffset - snippetStart),
      matchLength
    })
    next = cursor.next()
  }

  return { matches, count: matches.length, truncated }
}

export function collectMatches(
  state: EditorState,
  terms: SearchTerms,
  limit = 3000
): CollectResult {
  const query = createSearchQuery(terms)
  if (!query) return { ranges: [], count: 0, truncated: false }

  const ranges: MatchRange[] = []
  let count = 0
  let truncated = false
  const cursor = query.getCursor(state)
  let next = cursor.next()
  while (!next.done) {
    count++
    if (ranges.length < limit) {
      ranges.push({ from: next.value.from, to: next.value.to })
    } else {
      truncated = true
      break
    }
    next = cursor.next()
  }
  return { ranges, count, truncated }
}

function applyQuery(view: EditorView, terms: SearchTerms): SearchQuery | null {
  const query = createSearchQuery(terms)
  if (!query) return null
  view.dispatch({ effects: setSearchQuery.of(query) })
  return query
}

export function findNextIn(view: EditorView, terms: SearchTerms): FindOutcome {
  const query = applyQuery(view, terms)
  if (!query) return terms.query ? 'invalid' : 'none'
  return findNext(view) ? 'ok' : 'none'
}

export function findPreviousIn(view: EditorView, terms: SearchTerms): FindOutcome {
  const query = applyQuery(view, terms)
  if (!query) return terms.query ? 'invalid' : 'none'
  return findPrevious(view) ? 'ok' : 'none'
}

export function replaceNextIn(view: EditorView, terms: SearchTerms): boolean {
  const query = applyQuery(view, terms)
  if (!query) return false
  return replaceNext(view)
}

export function replaceAllIn(view: EditorView, terms: SearchTerms): boolean {
  const query = applyQuery(view, terms)
  if (!query) return false
  return replaceAll(view)
}
