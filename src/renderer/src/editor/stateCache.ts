import type { EditorState } from '@codemirror/state'

const states = new Map<string, EditorState>()

export function getEditorState(tabId: string): EditorState | undefined {
  return states.get(tabId)
}

export function setEditorState(tabId: string, state: EditorState): void {
  states.set(tabId, state)
}

export function deleteEditorState(tabId: string): void {
  states.delete(tabId)
}

export function getAllEditorStateIds(): string[] {
  return [...states.keys()]
}
