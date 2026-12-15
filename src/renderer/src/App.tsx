import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { samePath } from '@shared/paths'
import { useEditorStore } from './store/editorStore'
import { useSearchStore } from './store/searchStore'
import { useDocumentSearchStore } from './store/documentSearchStore'
import { EditorPane } from './editor/EditorPane'
import { PreviewPane } from './components/PreviewPane'
import { MarkdownToolbar } from './components/MarkdownToolbar'
import { TabBar } from './components/TabBar'
import { StatusBar } from './components/StatusBar'
import { Welcome } from './components/Welcome'
import { FindDialog } from './components/FindDialog'
import type { FindTab } from './components/FindDialog'
import { FindInFilesPanel } from './components/FindInFilesPanel'
import { DocumentSearchPanel } from './components/DocumentSearchPanel'
import { SettingsDialog } from './components/SettingsDialog'
import { GotoDialog } from './components/GotoDialog'
import { AboutDialog } from './components/AboutDialog'
import { ShortcutsDialog } from './components/ShortcutsDialog'
import {
  changeSettings,
  handleRequestClose,
  openPath,
  reloadTabFromDisk,
  restoreWorkspace
} from './controller/documentController'
import { initializeUiSync } from './controller/uiSync'
import { handleMenuAction } from './controller/menuActions'

export default function App() {
  const settings = useEditorStore((state) => state.settings)
  const tabs = useEditorStore((state) => state.tabs)
  const activeId = useEditorStore((state) => state.activeId)
  const previewOpen = useEditorStore((state) => state.previewOpen)
  const filesSearchOpen = useSearchStore((state) => state.panelOpen)
  const docSearchOpen = useDocumentSearchStore((state) => state.open)
  const activeTab = tabs.find((tab) => tab.id === activeId)
  const showPreview =
    previewOpen && (activeTab?.languageId === 'html' || activeTab?.languageId === 'markdown')

  const [findOpen, setFindOpen] = useState(false)
  const [findTab, setFindTab] = useState<FindTab>('find')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [gotoOpen, setGotoOpen] = useState(false)
  const [aboutOpen, setAboutOpen] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [resizing, setResizing] = useState(false)
  const [dragRatio, setDragRatio] = useState<number | null>(null)
  const dragRatioRef = useRef<number | null>(null)
  const resizingRef = useRef(false)
  const splitRef = useRef<HTMLDivElement>(null)
  const mainAreaRef = useRef<HTMLDivElement>(null)
  const [resultsResizing, setResultsResizing] = useState(false)
  const [resultsHeight, setResultsHeight] = useState<number | null>(null)
  const resultsHeightRef = useRef<number | null>(null)
  const resultsDraggingRef = useRef(false)
  const previewRatio = dragRatio ?? settings?.previewRatio ?? 0.45
  const resultsOpen = filesSearchOpen || docSearchOpen
  const resultsPanelHeight = resultsHeight ?? settings?.resultsPanelHeight ?? 264

  const ratioFromPointer = (clientX: number): number | null => {
    const element = splitRef.current
    if (!element) return null
    const rect = element.getBoundingClientRect()
    if (rect.width <= 0) return null
    const minPreview = 280 / rect.width
    const maxPreview = 1 - 240 / rect.width
    if (minPreview >= maxPreview) return null
    return Math.max(minPreview, Math.min(maxPreview, (rect.right - clientX) / rect.width))
  }

  const updateRatio = (clientX: number): void => {
    const ratio = ratioFromPointer(clientX)
    if (ratio === null) return
    dragRatioRef.current = ratio
    setDragRatio(ratio)
  }

  const commitRatio = (ratio: number): void => {
    dragRatioRef.current = ratio
    setDragRatio(ratio)
    void changeSettings({ previewRatio: ratio })
  }

  const beginResize = (event: React.PointerEvent<HTMLDivElement>): void => {
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    resizingRef.current = true
    setResizing(true)
    updateRatio(event.clientX)
  }

  const moveResize = (event: React.PointerEvent<HTMLDivElement>): void => {
    if (!resizingRef.current) return
    updateRatio(event.clientX)
  }

  const finishResize = (): void => {
    if (!resizingRef.current) return
    resizingRef.current = false
    setResizing(false)
    const ratio = dragRatioRef.current
    if (ratio !== null) void changeSettings({ previewRatio: ratio })
  }

  const endResize = (event: React.PointerEvent<HTMLDivElement>): void => {
    if (!resizingRef.current) return
    try {
      event.currentTarget.releasePointerCapture(event.pointerId)
    } catch {
      // Pointer capture may already be gone.
    }
    finishResize()
  }

  const resizeKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const current = dragRatio ?? settings?.previewRatio ?? 0.45
    const delta = event.key === 'ArrowLeft' ? 0.03 : -0.03
    commitRatio(Math.max(0.2, Math.min(0.8, current + delta)))
  }

  const clampResultsHeight = (height: number): number => {
    const area = mainAreaRef.current
    const max = area ? Math.max(120, area.getBoundingClientRect().height - 180) : 640
    return Math.max(120, Math.min(max, height))
  }

  const updateResultsHeight = (clientY: number): void => {
    const area = mainAreaRef.current
    if (!area) return
    const rect = area.getBoundingClientRect()
    const next = clampResultsHeight(rect.bottom - clientY)
    resultsHeightRef.current = next
    setResultsHeight(next)
  }

  const commitResultsHeight = (height: number): void => {
    const next = clampResultsHeight(height)
    resultsHeightRef.current = next
    setResultsHeight(next)
    void changeSettings({ resultsPanelHeight: next })
  }

  const beginResultsResize = (event: React.PointerEvent<HTMLDivElement>): void => {
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    resultsDraggingRef.current = true
    setResultsResizing(true)
    updateResultsHeight(event.clientY)
  }

  const moveResultsResize = (event: React.PointerEvent<HTMLDivElement>): void => {
    if (!resultsDraggingRef.current) return
    updateResultsHeight(event.clientY)
  }

  const finishResultsResize = (): void => {
    if (!resultsDraggingRef.current) return
    resultsDraggingRef.current = false
    setResultsResizing(false)
    const height = resultsHeightRef.current
    if (height !== null) void changeSettings({ resultsPanelHeight: height })
  }

  const endResultsResize = (event: React.PointerEvent<HTMLDivElement>): void => {
    if (!resultsDraggingRef.current) return
    try {
      event.currentTarget.releasePointerCapture(event.pointerId)
    } catch {
      // Pointer capture may already be released.
    }
    finishResultsResize()
  }

  const resultsResizeKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
    event.preventDefault()
    const delta = event.key === 'ArrowUp' ? 24 : -24
    commitResultsHeight(resultsPanelHeight + delta)
  }

  useEffect(() => {
    initializeUiSync()
    let cancelled = false

    void (async () => {
      try {
        const loaded = await window.api.getSettings()
        if (cancelled) return
        useEditorStore.getState().setSettings(loaded)
        await restoreWorkspace()
      } catch (error) {
        if (cancelled) return
        await window.api.showMessage({
          type: 'error',
          title: '启动失败',
          message: '无法加载应用设置。',
          detail: error instanceof Error ? error.message : String(error),
          buttons: ['确定']
        })
      }
    })()

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (settings) document.documentElement.dataset.theme = settings.theme
  }, [settings?.theme])

  useEffect(() => {
    useDocumentSearchStore.getState().close()
  }, [activeId])

  useEffect(() => {
    return window.api.onRequestClose(() => {
      void handleRequestClose()
    })
  }, [])

  useEffect(() => {
    return window.api.onSearchEvent((event) => {
      const store = useSearchStore.getState()
      if (event.type === 'batch') {
        store.appendBatch(
          event.matches,
          event.filesScanned,
          event.totalMatches,
          event.truncated
        )
      } else {
        store.finish(event)
      }
    })
  }, [])

  useEffect(() => {
    return window.api.onExternalChange(async (event) => {
      const state = useEditorStore.getState()
      const tab = state.tabs.find((item) => item.filePath && samePath(item.filePath, event.path))
      if (!tab) return
      if (tab.mtimeMs && event.mtimeMs <= tab.mtimeMs) return

      const choice = await window.api.showMessage({
        type: 'question',
        title: '文件已被修改',
        message: `“${tab.fileName}”已在磁盘上被修改。`,
        detail: tab.dirty ? '重新加载将丢弃当前未保存的修改。' : undefined,
        buttons: tab.dirty
          ? ['重新加载（丢弃修改）', '保留当前内容']
          : ['重新加载', '保留当前内容'],
        defaultId: 0,
        cancelId: 1
      })
      if (choice === 0) await reloadTabFromDisk(tab.id, event.mtimeMs)
    })
  }, [])

  const ready = settings !== null

  useEffect(() => {
    if (!ready) return
    return window.api.onMenuAction((action) => {
      handleMenuAction(action, {
        openFind: (tab) => {
          setFindTab(tab)
          setFindOpen(true)
        },
        openGoto: () => setGotoOpen(true),
        openSettings: () => setSettingsOpen(true),
        openShortcuts: () => setShortcutsOpen(true),
        openAbout: () => setAboutOpen(true)
      })
    })
  }, [ready])

  useEffect(() => {
    const onDragOver = (event: DragEvent): void => {
      if (event.dataTransfer?.types.includes('Files')) event.preventDefault()
    }
    const onDrop = (event: DragEvent): void => {
      const files = event.dataTransfer?.files
      if (!files || files.length === 0) return
      event.preventDefault()
      for (const file of Array.from(files)) {
        const filePath = window.api.getPathForFile(file)
        if (filePath) void openPath(filePath)
      }
    }

    window.addEventListener('dragover', onDragOver)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('dragover', onDragOver)
      window.removeEventListener('drop', onDrop)
    }
  }, [])

  if (!settings) {
    return <div className="boot-screen">正在启动 OpenNote…</div>
  }

  return (
    <div className="app" data-theme={settings.theme}>
      <TabBar />
      <div className={`main-area ${resultsResizing ? 'resizing-results' : ''}`} ref={mainAreaRef}>
        <div
          className={`editor-split ${resizing ? 'resizing' : ''}`}
          ref={splitRef}
          style={{ '--preview-width': `${previewRatio * 100}%` } as CSSProperties}
        >
          <div className="editor-column">
            {activeTab?.languageId === 'markdown' ? <MarkdownToolbar /> : null}
            <EditorPane />
          </div>
          {showPreview ? (
            <>
              <div
                className="split-resizer"
                role="separator"
                aria-orientation="vertical"
                aria-label="调整预览宽度"
                tabIndex={0}
                title="拖动调整预览宽度，双击重置"
                onPointerDown={beginResize}
                onPointerMove={moveResize}
                onPointerUp={endResize}
                onPointerCancel={endResize}
                onLostPointerCapture={finishResize}
                onDoubleClick={() => commitRatio(0.45)}
                onKeyDown={resizeKeyDown}
              />
              <PreviewPane />
            </>
          ) : null}
        </div>
        {tabs.length === 0 ? <Welcome /> : null}
        {resultsOpen ? (
          <>
            <div
              className="results-resizer"
              role="separator"
              aria-orientation="horizontal"
              aria-label="调整结果面板高度"
              tabIndex={0}
              title="拖动调整结果面板高度，双击复位"
              onPointerDown={beginResultsResize}
              onPointerMove={moveResultsResize}
              onPointerUp={endResultsResize}
              onPointerCancel={endResultsResize}
              onLostPointerCapture={finishResultsResize}
              onDoubleClick={() => commitResultsHeight(264)}
              onKeyDown={resultsResizeKeyDown}
            />
            <div className="results-dock" style={{ height: resultsPanelHeight }}>
              <DocumentSearchPanel />
              <FindInFilesPanel />
            </div>
          </>
        ) : null}
      </div>
      <StatusBar />

      <FindDialog
        open={findOpen}
        initialTab={findTab}
        onClose={() => setFindOpen(false)}
      />
      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <GotoDialog open={gotoOpen} onClose={() => setGotoOpen(false)} />
      <AboutDialog open={aboutOpen} onClose={() => setAboutOpen(false)} />
      <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  )
}
