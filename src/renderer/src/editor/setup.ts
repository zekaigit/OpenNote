import { Compartment, EditorState } from '@codemirror/state'
import type { Extension, StateCommand, StateEffect } from '@codemirror/state'
import {
  EditorView,
  crosshairCursor,
  drawSelection,
  dropCursor,
  highlightActiveLine,
  highlightActiveLineGutter,
  highlightSpecialChars,
  keymap,
  lineNumbers,
  rectangularSelection
} from '@codemirror/view'
import { copyLineDown, defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import {
  HighlightStyle,
  bracketMatching,
  defaultHighlightStyle,
  foldGutter,
  foldKeymap,
  indentOnInput,
  indentUnit,
  syntaxHighlighting
} from '@codemirror/language'
import { highlightSelectionMatches, search } from '@codemirror/search'
import { oneDarkHighlightStyle } from '@codemirror/theme-one-dark'
import { tags } from '@lezer/highlight'
import type { Settings, ThemeId } from '@shared/types'
import { useEditorStore } from '../store/editorStore'
import { setEditorState } from './stateCache'
import { emitDocumentChanged } from './docEvents'
import { languageExtension } from './languages'
import { searchHighlightField } from './highlightMatches'

export const languageCompartment = new Compartment()
export const readOnlyCompartment = new Compartment()
export const tabSizeCompartment = new Compartment()
export const indentUnitCompartment = new Compartment()

export const themeCompartment = new Compartment()
export const fontCompartment = new Compartment()
export const wrapCompartment = new Compartment()
export const lineNumbersCompartment = new Compartment()
export const foldGutterCompartment = new Compartment()
export const activeLineCompartment = new Compartment()

export interface EditorStateOptions {
  languageId: string
  readOnly: boolean
  settings: Settings
}

function indentString(settings: Settings): string {
  return settings.insertSpaces ? ' '.repeat(settings.tabSize) : '\t'
}

export function createEditorState(text: string, options: EditorStateOptions): EditorState {
  return EditorState.create({
    doc: text,
    extensions: [
      EditorState.allowMultipleSelections.of(true),
      tabSizeCompartment.of(EditorState.tabSize.of(options.settings.tabSize)),
      indentUnitCompartment.of(indentUnit.of(indentString(options.settings))),
      languageCompartment.of(languageExtension(options.languageId) ?? []),
      readOnlyCompartment.of(
        options.readOnly
          ? [EditorState.readOnly.of(true), EditorView.editable.of(false)]
          : []
      ),
      history(),
      search(),
      searchHighlightField,
      buildViewExtensions(options.settings)
    ]
  })
}

export function buildViewExtensions(settings: Settings): Extension[] {
  return [
    lineNumbersCompartment.of(settings.showLineNumbers ? lineNumbers() : []),
    foldGutterCompartment.of(settings.showFoldGutter ? foldGutter() : []),
    activeLineCompartment.of(
      settings.highlightActiveLine ? [highlightActiveLine(), highlightActiveLineGutter()] : []
    ),
    themeCompartment.of(themeExtension(settings.theme)),
    fontCompartment.of(fontExtension(settings.fontFamily, settings.fontSize)),
    wrapCompartment.of(settings.wordWrap ? EditorView.lineWrapping : []),
    drawSelection(),
    dropCursor(),
    rectangularSelection(),
    crosshairCursor(),
    highlightSpecialChars(),
    bracketMatching(),
    indentOnInput(),
    highlightSelectionMatches(),
    keymap.of([
      ...historyKeymap,
      ...defaultKeymap,
      ...foldKeymap,
      indentWithTab,
      { key: 'Mod-d', run: wrapStateCommand(copyLineDown) }
    ]),
    EditorView.contentAttributes.of({ spellcheck: 'false' }),
    EditorView.updateListener.of((update) => {
      const store = useEditorStore.getState()
      const activeId = store.activeId
      if (!activeId) return

      setEditorState(activeId, update.view.state)

      if (update.docChanged) {
        const tab = store.tabs.find((item) => item.id === activeId)
        if (tab && !tab.dirty) store.updateTab(activeId, { dirty: true })
        emitDocumentChanged(activeId)
      }

      if (update.docChanged || update.selectionSet) {
        const main = update.state.selection.main
        const line = update.state.doc.lineAt(main.head)
        store.setCursor({
          line: line.number,
          column: main.head - line.from + 1,
          selectionLength: Math.abs(main.to - main.from),
          length: update.state.doc.length
        })
      }
    })
  ]
}

function wrapStateCommand(command: StateCommand): (view: EditorView) => boolean {
  return (view) =>
    command({
      state: view.state,
      dispatch: (transaction) => view.dispatch(transaction)
    })
}

const lightTheme = EditorView.theme(
  {
    '&': { color: '#24292f', backgroundColor: '#ffffff' },
    '.cm-content': { caretColor: '#24292f' },
    '.cm-cursor, .cm-dropCursor': { borderLeftColor: '#24292f' },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
      backgroundColor: '#cfe3ff'
    },
    '.cm-gutters': {
      backgroundColor: '#f3f5f7',
      color: '#8a9199',
      borderRight: '1px solid #e3e6e8'
    },
    '.cm-activeLineGutter': { backgroundColor: '#e9edf1', color: '#4b5563' },
    '.cm-activeLine': { backgroundColor: 'rgba(47, 111, 219, 0.06)' },
    '.cm-lineNumbers .cm-gutterElement': { padding: '0 10px 0 14px' },
    '.cm-foldGutter .cm-gutterElement': { padding: '0 6px' },
    '.cm-searchMatch': { backgroundColor: 'rgba(255, 196, 0, 0.35)' },
    '.cm-searchMatch.cm-searchMatch-selected': { backgroundColor: 'rgba(255, 145, 0, 0.55)' },
    '.cm-find-all-match': {
      backgroundColor: 'rgba(255, 213, 0, 0.32)',
      outline: '1px solid rgba(214, 170, 0, 0.55)'
    },
    '&.cm-focused': { outline: 'none' }
  },
  { dark: false }
)

const eyeCareHighlight = HighlightStyle.define([
  { tag: tags.comment, color: '#7a8574', fontStyle: 'italic' },
  { tag: [tags.keyword, tags.operator], color: '#7a4b3a' },
  { tag: [tags.string, tags.regexp], color: '#4f6b3a' },
  { tag: [tags.number, tags.bool, tags.null], color: '#8a6420' },
  { tag: [tags.variableName, tags.propertyName], color: '#3d5f6b' },
  {
    tag: [tags.function(tags.variableName), tags.definition(tags.variableName)],
    color: '#3f6b4e'
  },
  { tag: [tags.typeName, tags.className], color: '#5f4a7a' },
  { tag: tags.tagName, color: '#7a4b3a' },
  { tag: tags.attributeName, color: '#8a5a2b' },
  { tag: [tags.heading, tags.strong], color: '#2d372d', fontWeight: '600' },
  { tag: tags.emphasis, fontStyle: 'italic' },
  { tag: [tags.link, tags.url], color: '#3f7d52', textDecoration: 'underline' },
  { tag: [tags.meta, tags.processingInstruction], color: '#687366' },
  { tag: tags.invalid, color: '#b4403a' }
])

const eyeCareTheme = EditorView.theme(
  {
    '&': { color: '#2d372d', backgroundColor: '#f7f9f2' },
    '.cm-content': { caretColor: '#2d372d' },
    '.cm-cursor, .cm-dropCursor': { borderLeftColor: '#2d372d' },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
      backgroundColor: '#cfe2c4'
    },
    '.cm-gutters': {
      backgroundColor: '#eef3e7',
      color: '#7b8574',
      borderRight: '1px solid #d4deca'
    },
    '.cm-activeLineGutter': { backgroundColor: '#e5ecd9', color: '#4f5f4b' },
    '.cm-activeLine': { backgroundColor: 'rgba(63, 125, 82, 0.07)' },
    '.cm-lineNumbers .cm-gutterElement': { padding: '0 10px 0 14px' },
    '.cm-foldGutter .cm-gutterElement': { padding: '0 6px' },
    '.cm-searchMatch': { backgroundColor: 'rgba(196, 154, 42, 0.3)' },
    '.cm-searchMatch.cm-searchMatch-selected': { backgroundColor: 'rgba(180, 126, 22, 0.5)' },
    '.cm-find-all-match': {
      backgroundColor: 'rgba(205, 170, 40, 0.26)',
      outline: '1px solid rgba(159, 126, 24, 0.45)'
    },
    '&.cm-focused': { outline: 'none' }
  },
  { dark: false }
)

const darkTheme = EditorView.theme(
  {
    '&': { color: '#d8dee9', backgroundColor: '#1b1e24' },
    '.cm-content': { caretColor: '#d8dee9' },
    '.cm-gutters': {
      backgroundColor: '#16191e',
      color: '#7d8590',
      borderRight: '1px solid #2b3038'
    },
    '.cm-activeLineGutter': { backgroundColor: '#20242b', color: '#c9d1d9' },
    '.cm-activeLine': { backgroundColor: 'rgba(255, 255, 255, 0.05)' },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
      backgroundColor: '#2d4a6b'
    },
    '.cm-lineNumbers .cm-gutterElement': { padding: '0 10px 0 14px' },
    '.cm-foldGutter .cm-gutterElement': { padding: '0 6px' },
    '.cm-searchMatch': { backgroundColor: 'rgba(234, 92, 0, 0.4)' },
    '.cm-searchMatch.cm-searchMatch-selected': { backgroundColor: 'rgba(255, 140, 0, 0.6)' },
    '.cm-find-all-match': {
      backgroundColor: 'rgba(255, 213, 0, 0.22)',
      outline: '1px solid rgba(255, 213, 0, 0.35)'
    },
    '&.cm-focused': { outline: 'none' }
  },
  { dark: true }
)

function themeExtension(theme: ThemeId): Extension {
  if (theme === 'dark') return [syntaxHighlighting(oneDarkHighlightStyle), darkTheme]
  if (theme === 'eye-care') return [syntaxHighlighting(eyeCareHighlight), eyeCareTheme]
  return [syntaxHighlighting(defaultHighlightStyle, { fallback: true }), lightTheme]
}

function fontExtension(fontFamily: string, fontSize: number): Extension {
  return EditorView.theme({
    '&': { fontSize: `${fontSize}px` },
    '.cm-content, .cm-gutters': { fontFamily },
    '.cm-content': { lineHeight: '1.55' },
    '.cm-gutters': { fontSize: `${Math.max(10, fontSize - 1)}px` }
  })
}

function settingsEffects(settings: Settings, forceWrap = false): StateEffect<unknown>[] {
  return [
    themeCompartment.reconfigure(themeExtension(settings.theme)),
    fontCompartment.reconfigure(fontExtension(settings.fontFamily, settings.fontSize)),
    wrapCompartment.reconfigure(
      settings.wordWrap || forceWrap ? EditorView.lineWrapping : []
    ),
    lineNumbersCompartment.reconfigure(settings.showLineNumbers ? lineNumbers() : []),
    foldGutterCompartment.reconfigure(settings.showFoldGutter ? foldGutter() : []),
    activeLineCompartment.reconfigure(
      settings.highlightActiveLine ? [highlightActiveLine(), highlightActiveLineGutter()] : []
    ),
    tabSizeCompartment.reconfigure(EditorState.tabSize.of(settings.tabSize)),
    indentUnitCompartment.reconfigure(indentUnit.of(indentString(settings)))
  ]
}

export function applySettingsToView(
  view: EditorView,
  settings: Settings,
  forceWrap = false
): void {
  view.dispatch({ effects: settingsEffects(settings, forceWrap) })
}

export function applySettingsToState(
  state: EditorState,
  settings: Settings,
  forceWrap = false
): EditorState {
  return state.update({ effects: settingsEffects(settings, forceWrap) }).state
}

export function stateWithLanguage(state: EditorState, languageId: string): EditorState {
  return state.update({
    effects: languageCompartment.reconfigure(languageExtension(languageId) ?? [])
  }).state
}

export function stateWithReadOnly(state: EditorState, readOnly: boolean): EditorState {
  return state.update({
    effects: readOnlyCompartment.reconfigure(
      readOnly ? [EditorState.readOnly.of(true), EditorView.editable.of(false)] : []
    )
  }).state
}
