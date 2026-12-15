import { EditorView } from '@codemirror/view'
import type { StateCommand } from '@codemirror/state'
import {
  copyLineDown,
  deleteLine,
  moveLineDown,
  moveLineUp,
  redo,
  selectAll,
  undo
} from '@codemirror/commands'

export interface RevealTarget {
  line: number
  column: number
  length: number
}

let currentView: EditorView | null = null
let pendingReveal: { tabId: string; target: RevealTarget } | null = null

export function setCurrentView(view: EditorView | null): void {
  currentView = view
}

export function getCurrentView(): EditorView | null {
  return currentView
}

function runStateCommand(command: StateCommand): void {
  const view = currentView
  if (!view) return
  command({
    state: view.state,
    dispatch: (transaction) => view.dispatch(transaction)
  })
}

export function runUndo(): void {
  runStateCommand(undo)
}

export function runRedo(): void {
  runStateCommand(redo)
}

export function runSelectAll(): void {
  runStateCommand(selectAll)
}

export function runDeleteLine(): void {
  if (currentView) deleteLine(currentView)
}

export function runDuplicateLine(): void {
  runStateCommand(copyLineDown)
}

export function runMoveLineUp(): void {
  runStateCommand(moveLineUp)
}

export function runMoveLineDown(): void {
  runStateCommand(moveLineDown)
}

export function setPendingReveal(tabId: string, target: RevealTarget): void {
  pendingReveal = { tabId, target }
}

export function consumePendingReveal(tabId: string): void {
  if (!pendingReveal || pendingReveal.tabId !== tabId) return
  const target = pendingReveal.target
  pendingReveal = null
  revealInView(target)
}

export function revealInView(target: RevealTarget): void {
  const view = currentView
  if (!view) return
  const doc = view.state.doc
  const lineNumber = Math.max(1, Math.min(target.line, doc.lines))
  const line = doc.line(lineNumber)
  const from = Math.min(line.to, line.from + Math.max(0, target.column - 1))
  const to = Math.min(doc.length, from + Math.max(0, target.length))

  view.dispatch({
    selection: { anchor: from, head: to },
    effects: EditorView.scrollIntoView(from, { y: 'center' })
  })
  view.focus()
}

export function goToLine(lineNumber: number): void {
  const view = currentView
  if (!view) return
  const doc = view.state.doc
  const line = doc.line(Math.max(1, Math.min(lineNumber, doc.lines)))
  view.dispatch({
    selection: { anchor: line.from },
    effects: EditorView.scrollIntoView(line.from, { y: 'center' })
  })
  view.focus()
}
