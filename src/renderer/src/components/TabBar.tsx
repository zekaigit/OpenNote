import { useEffect, useState } from 'react'
import type { MouseEvent as ReactMouseEvent } from 'react'
import { useEditorStore } from '../store/editorStore'
import {
  closeOtherTabs,
  closeTab,
  createUntitledTab,
  openFileDialog,
  reloadTabFromDisk
} from '../controller/documentController'

interface ContextMenuState {
  x: number
  y: number
  tabId: string
}

export function TabBar() {
  const tabs = useEditorStore((state) => state.tabs)
  const activeId = useEditorStore((state) => state.activeId)
  const setActive = useEditorStore((state) => state.setActive)
  const [menu, setMenu] = useState<ContextMenuState | null>(null)

  useEffect(() => {
    if (!menu) return
    const close = (): void => setMenu(null)
    window.addEventListener('click', close)
    window.addEventListener('contextmenu', close)
    return () => {
      window.removeEventListener('click', close)
      window.removeEventListener('contextmenu', close)
    }
  }, [menu])

  const openContextMenu = (event: ReactMouseEvent, tabId: string): void => {
    event.preventDefault()
    event.stopPropagation()
    setMenu({ x: event.clientX, y: event.clientY, tabId })
  }

  const contextTab = menu ? tabs.find((tab) => tab.id === menu.tabId) : null

  const reloadFromDisk = async (tabId: string): Promise<void> => {
    const tab = useEditorStore.getState().tabs.find((item) => item.id === tabId)
    if (!tab?.filePath) return

    if (tab.dirty) {
      const choice = await window.api.showMessage({
        type: 'warning',
        title: '重新加载',
        message: '是否放弃未保存的修改并从磁盘重新加载？',
        buttons: ['重新加载', '取消'],
        defaultId: 1,
        cancelId: 1
      })
      if (choice !== 0) return
    }

    try {
      const stat = await window.api.statFile(tab.filePath)
      await reloadTabFromDisk(tab.id, stat.mtimeMs)
    } catch (error) {
      await window.api.showMessage({
        type: 'error',
        message: '重新加载失败',
        detail: error instanceof Error ? error.message : String(error),
        buttons: ['确定']
      })
    }
  }

  return (
    <div className="tab-bar">
      <div className="tab-list">
        {tabs.map((tab) => (
          <div
            key={tab.id}
            className={`tab ${tab.id === activeId ? 'active' : ''}`}
            title={tab.filePath ?? tab.fileName}
            onClick={() => setActive(tab.id)}
            onAuxClick={(event) => {
              if (event.button === 1) {
                event.preventDefault()
                void closeTab(tab.id)
              }
            }}
            onContextMenu={(event) => openContextMenu(event, tab.id)}
          >
            <span className={`tab-dirty ${tab.dirty ? 'visible' : ''}`} aria-hidden="true">
              ●
            </span>
            <span className="tab-name">{tab.fileName}</span>
            {tab.readOnly ? <span className="tab-badge">只读</span> : null}
            <button
              type="button"
              className="tab-close"
              title="关闭标签"
              onClick={(event) => {
                event.stopPropagation()
                void closeTab(tab.id)
              }}
            >
              ×
            </button>
          </div>
        ))}
        <button type="button" className="tab-new" title="新建文件" onClick={createUntitledTab}>
          ＋
        </button>
        <button type="button" className="tab-open" title="打开文件" onClick={() => void openFileDialog()}>
          ⌂
        </button>
      </div>

      {menu ? (
        <div
          className="context-menu"
          style={{ left: menu.x, top: menu.y }}
          onClick={(event) => event.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => {
              void closeTab(menu.tabId)
              setMenu(null)
            }}
          >
            关闭
          </button>
          <button
            type="button"
            onClick={() => {
              void closeOtherTabs(menu.tabId)
              setMenu(null)
            }}
          >
            关闭其他标签
          </button>
          {contextTab &&
          (contextTab.languageId === 'markdown' || contextTab.languageId === 'html') ? (
            <>
              <div className="context-separator" />
              <button
                type="button"
                onClick={() => {
                  setActive(contextTab.id)
                  useEditorStore.getState().setPreviewOpen(true)
                  setMenu(null)
                }}
              >
                {contextTab.languageId === 'markdown' ? 'Markdown 预览' : 'HTML 预览'}
              </button>
            </>
          ) : null}
          <div className="context-separator" />
          <button
            type="button"
            disabled={!contextTab?.filePath}
            onClick={() => {
              if (contextTab?.filePath) void window.api.copyText(contextTab.filePath)
              setMenu(null)
            }}
          >
            复制文件路径
          </button>
          <button
            type="button"
            disabled={!contextTab?.filePath}
            onClick={() => {
              if (contextTab?.filePath) void window.api.showItemInFolder(contextTab.filePath)
              setMenu(null)
            }}
          >
            在资源管理器中显示
          </button>
          <div className="context-separator" />
          <button
            type="button"
            disabled={!contextTab?.filePath}
            onClick={() => {
              void reloadFromDisk(menu.tabId)
              setMenu(null)
            }}
          >
            重新加载
          </button>
        </div>
      ) : null}
    </div>
  )
}
