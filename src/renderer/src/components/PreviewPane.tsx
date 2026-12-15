import { useCallback, useEffect, useRef, useState } from 'react'
import { useEditorStore } from '../store/editorStore'
import { getEditorState } from '../editor/stateCache'
import { onDocumentChanged } from '../editor/docEvents'
import { buildHtmlPreviewDocument, directoryFileUrl } from '../preview/htmlPreviewDocument'
import { buildMarkdownPreviewDocument } from '../preview/markdown'
import {
  emitPreviewScroll,
  isSuppressedScroll,
  onSourceScroll,
  type PendingScroll
} from '../editor/scrollSync'
import { getCurrentView } from '../editor/viewRegistry'
import type { MarkdownReadingStyle } from '@shared/types'
import { changeSettings, openActiveInBrowser, openPath } from '../controller/documentController'

const MAX_PREVIEW_CHARS = 2_000_000
const PREVIEW_DEBOUNCE_MS = 400

const TOO_LARGE_DOCUMENT =
  '<!doctype html><html><body><p style="font-family: sans-serif; color: #888; padding: 16px;">' +
  '文档过大，已暂停自动预览。</p></body></html>'

interface PreviewAnchor {
  line: number
  top: number
}

interface AnchorCacheEntry {
  width: number
  height: number
  anchors: PreviewAnchor[]
}

const anchorCache = new WeakMap<Document, AnchorCacheEntry>()

/**
 * Collect block anchors in document order. Several nested elements may share
 * one source line (for example a list and its first item); keep the highest
 * one so scrolling to that line lands on the block start. Measurements are
 * cached until the preview layout size changes.
 */
function collectPreviewAnchors(doc: Document, win: Window): PreviewAnchor[] {
  const width = doc.documentElement.clientWidth
  const height = doc.documentElement.scrollHeight
  const cached = anchorCache.get(doc)
  if (cached && cached.width === width && cached.height === height) return cached.anchors

  const byLine = new Map<number, number>()
  for (const element of Array.from(doc.querySelectorAll('[data-source-line]'))) {
    const line = Number(element.getAttribute('data-source-line'))
    if (!Number.isFinite(line)) continue
    const top = element.getBoundingClientRect().top + win.scrollY
    const existing = byLine.get(line)
    if (existing === undefined || top < existing) byLine.set(line, top)
  }

  const anchors = Array.from(byLine, ([line, top]) => ({ line, top })).sort(
    (a, b) => a.line - b.line
  )
  anchorCache.set(doc, { width, height, anchors })
  return anchors
}

function previewLineAtScroll(doc: Document, win: Window): number {
  const anchors = collectPreviewAnchors(doc, win)
  if (anchors.length === 0) return 0

  const viewportTop = win.scrollY + 8
  let line = 0
  for (const anchor of anchors) {
    if (anchor.top > viewportTop) break
    line = anchor.line
  }
  return line
}

export function PreviewPane() {
  const activeId = useEditorStore((state) => state.activeId)
  const tabs = useEditorStore((state) => state.tabs)
  const setPreviewOpen = useEditorStore((state) => state.setPreviewOpen)
  const theme = useEditorStore((state) => state.settings?.theme ?? 'light')
  const readingStyle = useEditorStore((state) => state.settings?.markdownReadingStyle ?? 'github')
  const syncScroll = useEditorStore((state) => state.settings?.syncScroll ?? true)
  const activeTab = tabs.find((tab) => tab.id === activeId)
  const isMarkdown = activeTab?.languageId === 'markdown'

  const iframeRef = useRef<HTMLIFrameElement>(null)
  const suppressPreviewScrollRef = useRef<PendingScroll | null>(null)
  const [srcdoc, setSrcdoc] = useState('')
  const [tooLarge, setTooLarge] = useState(false)
  const [outline, setOutline] = useState<{ id: string; text: string; level: number }[]>([])
  const [outlineOpen, setOutlineOpen] = useState(false)

  const refresh = useCallback(() => {
    if (!activeId) return
    const tab = useEditorStore.getState().tabs.find((item) => item.id === activeId)
    if (!tab || (tab.languageId !== 'html' && tab.languageId !== 'markdown')) return

    const state = getEditorState(activeId)
    if (!state) return

    const text = state.doc.toString()
    if (text.length > MAX_PREVIEW_CHARS) {
      setTooLarge(true)
      setSrcdoc(buildHtmlPreviewDocument(TOO_LARGE_DOCUMENT, tab.filePath))
      return
    }

    setTooLarge(false)
    setSrcdoc(
      tab.languageId === 'markdown'
        ? buildMarkdownPreviewDocument(text, tab.filePath, theme, readingStyle)
        : buildHtmlPreviewDocument(text, tab.filePath)
    )
  }, [activeId, activeTab?.filePath, theme, readingStyle])

  useEffect(() => {
    setOutlineOpen(false)
    refresh()
  }, [refresh, activeId])

  useEffect(() => {
    let timer: number | undefined
    const unsubscribe = onDocumentChanged((tabId) => {
      if (tabId !== activeId) return
      if (timer !== undefined) window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        timer = undefined
        refresh()
      }, PREVIEW_DEBOUNCE_MS)
    })

    return () => {
      unsubscribe()
      if (timer !== undefined) window.clearTimeout(timer)
    }
  }, [activeId, refresh])

  useEffect(() => {
    if (!outlineOpen) return
    const close = (event: MouseEvent): void => {
      const target = event.target as Element | null
      if (target?.closest('.outline-menu') || target?.closest('.preview-outline')) return
      setOutlineOpen(false)
    }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [outlineOpen])

  const scrollToHeading = (id: string): void => {
    setOutlineOpen(false)
    const doc = iframeRef.current?.contentDocument
    doc?.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const scrollPreviewToLine = useCallback((line: number) => {
    const frame = iframeRef.current
    const win = frame?.contentWindow
    const doc = frame?.contentDocument
    if (!win || !doc) return

    const anchors = collectPreviewAnchors(doc, win)
    if (anchors.length === 0) return

    let target = 0
    if (line > anchors[0].line) {
      let previous = anchors[0]
      let next: PreviewAnchor | undefined
      for (const anchor of anchors) {
        if (anchor.line <= line) previous = anchor
        else {
          next = anchor
          break
        }
      }

      target = previous.top
      if (next && next.line > previous.line) {
        const ratio = (line - previous.line) / (next.line - previous.line)
        target = previous.top + (next.top - previous.top) * ratio
      }
    }

    const top = Math.max(0, target)
    if (Math.abs(win.scrollY - top) < 1) return
    suppressPreviewScrollRef.current = { position: top, until: performance.now() + 3000 }
    win.scrollTo({ top })
  }, [])

  const syncPreviewToEditor = useCallback(() => {
    const view = getCurrentView()
    if (!view) return
    const block = view.lineBlockAtHeight(view.scrollDOM.scrollTop + 2)
    const line = view.state.doc.lineAt(block.from).number - 1
    scrollPreviewToLine(line)
  }, [scrollPreviewToLine])

  useEffect(() => {
    return onSourceScroll((line) => {
      const store = useEditorStore.getState()
      const tab = store.tabs.find((item) => item.id === store.activeId)
      if (tab?.languageId !== 'markdown' || store.settings?.syncScroll === false) return
      scrollPreviewToLine(line)
    })
  }, [scrollPreviewToLine])

  const toggleSyncScroll = (): void => {
    const next = !syncScroll
    void changeSettings({ syncScroll: next })
    if (next) syncPreviewToEditor()
  }

  const handleFrameLoad = useCallback(() => {
    const frame = iframeRef.current
    const doc = frame?.contentDocument
    if (!doc) return

    const store = useEditorStore.getState()
    const tab = store.tabs.find((item) => item.id === store.activeId)
    if (tab?.languageId !== 'markdown') {
      setOutline([])
      return
    }

    const headings = Array.from(doc.querySelectorAll('h1, h2, h3, h4, h5, h6'))
      .map((heading) => ({
        id: heading.id,
        text: (heading.textContent ?? '').trim(),
        level: Number(heading.tagName.slice(1))
      }))
      .filter((heading) => heading.id && heading.text)
    setOutline(headings)

    const win = frame?.contentWindow
    if (win) {
      const markedWindow = win as Window & { __opennoteScroll?: boolean }
      if (!markedWindow.__opennoteScroll) {
        markedWindow.__opennoteScroll = true
        let scrollFrame = 0
        let lastLine = -1
        win.addEventListener(
          'scroll',
          () => {
            if (isSuppressedScroll(suppressPreviewScrollRef, win.scrollY) || scrollFrame) return
            scrollFrame = win.requestAnimationFrame(() => {
              scrollFrame = 0
              const current = useEditorStore.getState()
              const currentTab = current.tabs.find((item) => item.id === current.activeId)
              if (
                currentTab?.languageId !== 'markdown' ||
                current.settings?.syncScroll === false
              ) {
                return
              }

              const currentFrame = iframeRef.current
              const currentWin = currentFrame?.contentWindow
              const currentDoc = currentFrame?.contentDocument
              if (!currentWin || !currentDoc) return
              if (isSuppressedScroll(suppressPreviewScrollRef, currentWin.scrollY)) return

              const line = previewLineAtScroll(currentDoc, currentWin)
              if (line === lastLine) return
              lastLine = line
              emitPreviewScroll(line)
            })
          },
          { passive: true }
        )
      }
    }

    for (const pre of Array.from(doc.querySelectorAll('pre'))) {
      if (pre.querySelector('.code-copy-button')) continue
      const code = pre.querySelector('code')
      if (!code) continue

      const button = doc.createElement('button')
      button.type = 'button'
      button.className = 'code-copy-button'
      button.textContent = '复制'
      button.addEventListener('click', (event) => {
        event.preventDefault()
        event.stopPropagation()
        void window.api.copyText(code.textContent ?? '').then(() => {
          button.textContent = '已复制'
          window.setTimeout(() => {
            if (button.isConnected) button.textContent = '复制'
          }, 1200)
        })
      })
      pre.appendChild(button)
    }

    const markedDoc = doc as Document & { __opennoteLinks?: boolean }
    if (!markedDoc.__opennoteLinks) {
      markedDoc.__opennoteLinks = true

      doc.addEventListener('click', (event) => {
        setOutlineOpen(false)
        const target = event.target as Element | null
        const anchor = target?.closest ? target.closest('a') : null
        if (!anchor) return
        const href = anchor.getAttribute('href')
        if (!href || href.startsWith('#')) return

        event.preventDefault()

        if (/^(https?:|mailto:)/i.test(href)) {
          void window.api.openExternalUrl(href)
          return
        }

        if (/^[A-Za-z]:[\\/]/.test(href)) {
          void openPath(href)
          return
        }

        const current = useEditorStore.getState()
        const currentTab = current.tabs.find((item) => item.id === current.activeId)
        if (!currentTab?.filePath) return

        try {
          const url = new URL(href, directoryFileUrl(currentTab.filePath))
          if (url.protocol !== 'file:') return
          let path = decodeURIComponent(url.pathname)
          if (/^\/[A-Za-z]:/.test(path)) path = path.slice(1)
          void openPath(path)
        } catch {
          // Ignore malformed links.
        }
      })
    }

    if (useEditorStore.getState().settings?.syncScroll !== false) {
      const view = getCurrentView()
      const initialBlock = view?.lineBlockAtHeight((view?.scrollDOM.scrollTop ?? 0) + 2)
      const initialLine =
        view && initialBlock ? view.state.doc.lineAt(initialBlock.from).number - 1 : 0

      // The iframe may still be laying out on the first load. Sync now and, if
      // the editor is scrolled into the document, again once the typography
      // has settled, unless the reader has already started scrolling the
      // preview.
      let interacted = false
      const markInteracted = (): void => {
        interacted = true
      }
      if (win && initialLine > 0) {
        win.addEventListener('wheel', markInteracted, { passive: true, once: true })
        win.addEventListener('pointerdown', markInteracted, { once: true })
      }

      const syncAfterLayout = (): void => {
        if (interacted) return
        if (iframeRef.current?.contentDocument !== doc) return
        if (useEditorStore.getState().settings?.syncScroll === false) return
        syncPreviewToEditor()
      }

      syncAfterLayout()
      if (initialLine > 0) {
        window.requestAnimationFrame(syncAfterLayout)
        window.setTimeout(syncAfterLayout, 150)
        window.setTimeout(syncAfterLayout, 600)
      }
    }
  }, [syncPreviewToEditor])

  return (
    <section className="preview-pane">
      <header className="preview-header">
        <span className="preview-title">{isMarkdown ? 'Markdown 预览' : 'HTML 预览'}</span>
        <span className="preview-file" title={activeTab?.filePath ?? activeTab?.fileName}>
          {activeTab?.fileName ?? ''}
        </span>
        <span
          className="preview-badge"
          title="预览已禁用脚本与外部网络资源；需要完整效果请使用浏览器打开"
        >
          {tooLarge ? '已暂停' : '脚本/外链已禁用'}
        </span>
        {isMarkdown ? (
          <select
            className="preview-reading-style"
            title="阅读风格"
            value={readingStyle}
            onChange={(event) =>
              void changeSettings({
                markdownReadingStyle: event.target.value as MarkdownReadingStyle
              })
            }
          >
            <option value="github">GitHub</option>
            <option value="book">书籍</option>
            <option value="magazine">杂志</option>
          </select>
        ) : null}
        {isMarkdown ? (
          <button
            type="button"
            className={`preview-sync-button${syncScroll ? ' active' : ''}`}
            title={syncScroll ? '关闭源码与预览同步滚动' : '开启源码与预览同步滚动'}
            aria-pressed={syncScroll}
            onClick={toggleSyncScroll}
          >
            同步
          </button>
        ) : null}
        {isMarkdown && outline.length > 0 ? (
          <div className="preview-outline">
            <button
              type="button"
              className="secondary-button"
              title="文档大纲"
              onClick={() => setOutlineOpen((open) => !open)}
            >
              大纲
            </button>
          </div>
        ) : null}
        <div className="preview-actions">
          <button type="button" className="secondary-button" onClick={refresh}>
            刷新
          </button>
          {!isMarkdown ? (
            <button
              type="button"
              className="secondary-button"
              onClick={() => void openActiveInBrowser()}
            >
              浏览器
            </button>
          ) : null}
          <button
            type="button"
            className="icon-button"
            title="关闭预览"
            onClick={() => setPreviewOpen(false)}
          >
            ×
          </button>
        </div>
      </header>
      {isMarkdown && outlineOpen && outline.length > 0 ? (
        <div className="outline-menu">
          {outline.map((heading, index) => (
            <button
              key={`${heading.id}-${index}`}
              type="button"
              className={`outline-item level-${heading.level}`}
              onClick={() => scrollToHeading(heading.id)}
            >
              {heading.text}
            </button>
          ))}
        </div>
      ) : null}
      <iframe
        ref={iframeRef}
        className="preview-frame"
        title={isMarkdown ? 'Markdown 预览' : 'HTML 预览'}
        sandbox="allow-same-origin"
        referrerPolicy="no-referrer"
        srcDoc={srcdoc}
        onLoad={handleFrameLoad}
      />
    </section>
  )
}
