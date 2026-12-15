type LineListener = (line: number) => void

export interface PendingScroll {
  position: number
  until: number
}

/**
 * A programmatic scroll is expected to produce one scroll event. Recognize
 * that event by its final position instead of relying on a short time window,
 * which matters when the window is backgrounded and events are throttled.
 */
export function isSuppressedScroll(
  ref: { current: PendingScroll | null },
  position: number
): boolean {
  const pending = ref.current
  if (!pending) return false
  if (performance.now() > pending.until) {
    ref.current = null
    return false
  }
  if (Math.abs(position - pending.position) <= 3) {
    ref.current = null
    return true
  }
  ref.current = null
  return false
}

const sourceListeners = new Set<LineListener>()
const previewListeners = new Set<LineListener>()

/**
 * Source-scroll events carry a 0-based Markdown source line. Preview-scroll
 * events use the same coordinate space so the two panes can map directly.
 */
export function onSourceScroll(listener: LineListener): () => void {
  sourceListeners.add(listener)
  return () => sourceListeners.delete(listener)
}

export function emitSourceScroll(line: number): void {
  for (const listener of sourceListeners) listener(line)
}

export function onPreviewScroll(listener: LineListener): () => void {
  previewListeners.add(listener)
  return () => previewListeners.delete(listener)
}

export function emitPreviewScroll(line: number): void {
  for (const listener of previewListeners) listener(line)
}
