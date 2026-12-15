import { useEffect, useRef, useState } from 'react'
import { EditorView } from '@codemirror/view'
import type { EditorState } from '@codemirror/state'
import { useEditorStore } from '../store/editorStore'
import { getEditorState, setEditorState } from './stateCache'
import { applySettingsToState, applySettingsToView, createEditorState } from './setup'
import { consumePendingReveal, setCurrentView } from './viewRegistry'
import { changeSettings } from '../controller/documentController'
import { insertText } from './markdownCommands'
import {
  emitSourceScroll,
  isSuppressedScroll,
  onPreviewScroll,
  type PendingScroll
} from './scrollSync'
import { EditorContextMenu } from '../components/EditorContextMenu'

function updateCursorFromState(
  state: EditorState,
  setCursor: (cursor: {
    line: number
    column: number
    selectionLength: number
    length: number
  }) => void
): void {
  const main = state.selection.main
  const line = state.doc.lineAt(main.head)
  setCursor({
    line: line.number,
    column: main.head - line.from + 1,
    selectionLength: Math.abs(main.to - main.from),
    length: state.doc.length
  })
}

export function EditorPane() {
  const hostRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<EditorView | null>(null)
  const suppressEditorScrollRef = useRef<PendingScroll | null>(null)
  const activeId = useEditorStore((state) => state.activeId)
  const settings = useEditorStore((state) => state.settings)
  const previewOpen = useEditorStore((state) => state.previewOpen)
  const tabs = useEditorStore((state) => state.tabs)
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null)
  const activeTab = tabs.find((tab) => tab.id === activeId)
  const forceWrap =
    previewOpen &&
    (settings?.wrapInPreview ?? true) &&
    (activeTab?.languageId === 'html' || activeTab?.languageId === 'markdown')

  useEffect(() => {
    const host = hostRef.current
    const initialSettings = useEditorStore.getState().settings
    if (!host || !initialSettings) return

    const state = createEditorState('', {
      languageId: 'plaintext',
      readOnly: false,
      settings: initialSettings
    })
    const view = new EditorView({ state, parent: host })
    viewRef.current = view
    setCurrentView(view)

    return () => {
      setCurrentView(null)
      viewRef.current = null
      view.destroy()
    }
  }, [])

  useEffect(() => {
    const view = viewRef.current
    if (!view || !activeId) return
    const state = getEditorState(activeId)
    if (!state) return
    if (view.state !== state) view.setState(state)
    setContextMenu(null)
    view.focus()
    updateCursorFromState(view.state, useEditorStore.getState().setCursor)
    consumePendingReveal(activeId)
  }, [activeId])

  useEffect(() => {
    const view = viewRef.current
    if (!view) return

    let frame = 0
    let lastLine = -1
    const onScroll = (): void => {
      if (isSuppressedScroll(suppressEditorScrollRef, view.scrollDOM.scrollTop) || frame) return
      frame = window.requestAnimationFrame(() => {
        frame = 0
        if (isSuppressedScroll(suppressEditorScrollRef, view.scrollDOM.scrollTop)) return
        const current = useEditorStore.getState()
        const tab = current.tabs.find((item) => item.id === current.activeId)
        if (
          !current.previewOpen ||
          tab?.languageId !== 'markdown' ||
          current.settings?.syncScroll === false
        ) {
          return
        }

        const block = view.lineBlockAtHeight(view.scrollDOM.scrollTop + 2)
        const line = view.state.doc.lineAt(block.from).number - 1
        if (line === lastLine) return
        lastLine = line
        emitSourceScroll(line)
      })
    }

    view.scrollDOM.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.cancelAnimationFrame(frame)
      view.scrollDOM.removeEventListener('scroll', onScroll)
    }
  }, [])

  useEffect(() => {
    return onPreviewScroll((line) => {
      const view = viewRef.current
      if (!view) return
      const current = useEditorStore.getState()
      const tab = current.tabs.find((item) => item.id === current.activeId)
      if (
        !current.previewOpen ||
        tab?.languageId !== 'markdown' ||
        current.settings?.syncScroll === false
      ) {
        return
      }

      const lineNumber = Math.max(1, Math.min(view.state.doc.lines, line + 1))
      const block = view.lineBlockAt(view.state.doc.line(lineNumber).from)
      const target = Math.max(0, block.top - 4)
      if (Math.abs(view.scrollDOM.scrollTop - target) < 1) return
      suppressEditorScrollRef.current = { position: target, until: performance.now() + 3000 }
      view.scrollDOM.scrollTop = target
    })
  }, [])

  useEffect(() => {
    const view = viewRef.current
    const current = useEditorStore.getState().settings
    if (!view || !current) return

    applySettingsToView(view, current, forceWrap)

    const store = useEditorStore.getState()
    for (const tab of store.tabs) {
      if (tab.id === store.activeId) continue
      const state = getEditorState(tab.id)
      if (state) setEditorState(tab.id, applySettingsToState(state, current))
    }
  }, [
    settings?.theme,
    settings?.fontFamily,
    settings?.fontSize,
    settings?.wordWrap,
    settings?.wrapInPreview,
    settings?.showLineNumbers,
    settings?.showFoldGutter,
    settings?.highlightActiveLine,
    settings?.tabSize,
    settings?.insertSpaces,
    activeId,
    previewOpen,
    forceWrap
  ])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return

    const onContextMenu = (event: MouseEvent): void => {
      const store = useEditorStore.getState()
      const tab = store.tabs.find((item) => item.id === store.activeId)
      if (tab?.languageId !== 'markdown') return

      const view = viewRef.current
      if (!view || view.state.selection.main.empty) return

      event.preventDefault()
      event.stopPropagation()
      const x = Math.max(8, Math.min(event.clientX, window.innerWidth - 268))
      const y = Math.max(8, Math.min(event.clientY, window.innerHeight - 360))
      setContextMenu({ x, y })
    }

    host.addEventListener('contextmenu', onContextMenu, true)
    return () => host.removeEventListener('contextmenu', onContextMenu, true)
  }, [])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return

    const onPaste = (event: ClipboardEvent): void => {
      const store = useEditorStore.getState()
      const tab = store.tabs.find((item) => item.id === store.activeId)
      if (tab?.languageId !== 'markdown') return

      const items = event.clipboardData?.items
      if (!items) return
      const imageItem = Array.from(items).find(
        (item) => item.kind === 'file' && item.type.startsWith('image/')
      )
      if (!imageItem) return

      event.preventDefault()
      event.stopPropagation()

      const file = imageItem.getAsFile()
      if (!file) return

      if (!tab.filePath) {
        void window.api.showMessage({
          type: 'warning',
          title: '插入图片',
          message: '请先保存当前 Markdown 文件，再粘贴图片。',
          buttons: ['确定']
        })
        return
      }

      const tabId = tab.id
      const filePath = tab.filePath
      void (async () => {
        try {
          const data = await file.arrayBuffer()
          const saved = await window.api.saveImage(data, file.type, filePath)
          const current = useEditorStore.getState()
          if (current.activeId !== tabId) return
          const view = viewRef.current
          if (!view) return
          insertText(view, `

![图片](${saved.relativePath})

`)
        } catch (error) {
          await window.api.showMessage({
            type: 'error',
            title: '插入图片失败',
            message: '无法保存粘贴的图片。',
            detail: error instanceof Error ? error.message : String(error),
            buttons: ['确定']
          })
        }
      })()
    }

    host.addEventListener('paste', onPaste, true)
    return () => host.removeEventListener('paste', onPaste, true)
  }, [])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return

    const onWheel = (event: WheelEvent): void => {
      if (!event.ctrlKey) return
      event.preventDefault()
      const current = useEditorStore.getState().settings
      if (!current) return
      const delta = event.deltaY < 0 ? 1 : -1
      const nextSize = Math.max(8, Math.min(40, current.fontSize + delta))
      if (nextSize !== current.fontSize) {
        void changeSettings({ fontSize: nextSize })
      }
    }

    host.addEventListener('wheel', onWheel, { passive: false })
    return () => host.removeEventListener('wheel', onWheel)
  }, [])

  return (
    <>
      <div className="editor-pane" ref={hostRef} />
      {contextMenu ? (
        <EditorContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          onClose={() => setContextMenu(null)}
        />
      ) : null}
    </>
  )
}
