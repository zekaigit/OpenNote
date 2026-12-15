type DocumentChangedListener = (tabId: string) => void

const listeners = new Set<DocumentChangedListener>()

export function onDocumentChanged(listener: DocumentChangedListener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function emitDocumentChanged(tabId: string): void {
  for (const listener of listeners) listener(tabId)
}
