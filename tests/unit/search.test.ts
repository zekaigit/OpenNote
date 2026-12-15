import { describe, expect, it } from 'vitest'
import { EditorState } from '@codemirror/state'
import {
  collectDocumentMatches,
  collectMatches,
  createSearchQuery
} from '../../src/renderer/src/editor/searchCore'
import type { SearchTerms } from '../../src/renderer/src/store/searchStore'

function terms(patch: Partial<SearchTerms> = {}): SearchTerms {
  return {
    query: 'foo',
    replace: '',
    caseSensitive: false,
    wholeWord: false,
    regex: false,
    ...patch
  }
}

function state(doc = 'foo bar foo baz Foo food') {
  return EditorState.create({ doc })
}

describe('createSearchQuery', () => {
  it('rejects empty queries and invalid regexps', () => {
    expect(createSearchQuery(terms({ query: '' }))).toBeNull()
    expect(createSearchQuery(terms({ query: '((', regex: true }))).toBeNull()
  })

  it('accepts valid queries', () => {
    expect(createSearchQuery(terms())).not.toBeNull()
    expect(createSearchQuery(terms({ query: 'f.o', regex: true }))).not.toBeNull()
  })
})

describe('collectMatches', () => {
  it('counts case-insensitively by default', () => {
    const result = collectMatches(state(), terms())
    expect(result.count).toBe(4)
    expect(result.truncated).toBe(false)
  })

  it('respects case sensitivity', () => {
    const result = collectMatches(state(), terms({ caseSensitive: true }))
    expect(result.count).toBe(3)
  })

  it('respects whole-word matching', () => {
    const result = collectMatches(state(), terms({ wholeWord: true }))
    expect(result.count).toBe(3)
  })

  it('supports regular expressions', () => {
    const result = collectMatches(state(), terms({ query: 'f.o', regex: true }))
    expect(result.count).toBe(4)
    expect(result.ranges[0]).toEqual({ from: 0, to: 3 })
  })

  it('treats plain queries literally', () => {
    expect(collectMatches(state('a.b axb'), terms({ query: 'a.b' })).count).toBe(1)
    expect(collectMatches(state('a.b axb'), terms({ query: 'a.b', regex: true })).count).toBe(2)
  })

  it('collects line and column metadata for a results panel', () => {
    const result = collectDocumentMatches(
      EditorState.create({ doc: `alpha
beta alpha
` }),
      terms({ query: 'alpha' })
    )
    expect(result.count).toBe(2)
    expect(result.matches[0]).toMatchObject({
      line: 1,
      column: 1,
      lineText: 'alpha',
      matchStart: 0,
      matchLength: 5
    })
    expect(result.matches[1]).toMatchObject({
      line: 2,
      column: 6,
      lineText: 'beta alpha',
      matchStart: 5,
      matchLength: 5
    })
  })

  it('truncates document result metadata', () => {
    const result = collectDocumentMatches(EditorState.create({ doc: 'foo foo foo' }), terms(), 2)
    expect(result.matches).toHaveLength(2)
    expect(result.count).toBe(2)
    expect(result.truncated).toBe(true)
  })

  it('limits collected ranges', () => {
    const result = collectMatches(state(), terms(), 2)
    expect(result.ranges).toHaveLength(2)
    expect(result.count).toBe(3)
    expect(result.truncated).toBe(true)
  })
})
