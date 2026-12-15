import { useEffect, useRef, useState } from 'react'
import { useEditorStore } from '../store/editorStore'
import { useSearchStore } from '../store/searchStore'
import {
  clearSearchHighlights,
  findAllCurrentDoc,
  findNextCurrentDoc,
  findPreviousCurrentDoc,
  replaceAllCurrentDoc,
  replaceCurrentDoc
} from '../controller/searchActions'
import type { FindResult } from '../controller/searchActions'
import {
  cancelFindInFiles,
  initializeSearchDirectory,
  startFindInFiles
} from '../controller/searchController'
import { changeSettings } from '../controller/documentController'

export type FindTab = 'find' | 'replace' | 'files'

const FIND_POSITION_KEY = 'opennote.findDialog.position.v1'

interface FindPosition {
  x: number
  y: number
}

interface FindDragState {
  startX: number
  startY: number
  originX: number
  originY: number
  width: number
}

function readSavedPosition(): FindPosition | null {
  try {
    const raw = localStorage.getItem(FIND_POSITION_KEY)
    if (!raw) return null
    const value = JSON.parse(raw) as Partial<FindPosition>
    if (typeof value.x === 'number' && typeof value.y === 'number') {
      return { x: value.x, y: value.y }
    }
  } catch {
    // Ignore malformed saved positions.
  }
  return null
}

interface FindDialogProps {
  open: boolean
  initialTab: FindTab
  onClose: () => void
}

export function FindDialog({ open, initialTab, onClose }: FindDialogProps) {
  const [tab, setTab] = useState<FindTab>(initialTab)
  const [message, setMessage] = useState('')
  const queryRef = useRef<HTMLInputElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<FindPosition | null>(() => readSavedPosition())
  const positionRef = useRef<FindPosition | null>(position)
  const [dragging, setDragging] = useState(false)
  const dragRef = useRef<FindDragState | null>(null)

  const terms = useSearchStore((state) => state.terms)
  const setTerms = useSearchStore((state) => state.setTerms)
  const fileOptions = useSearchStore((state) => state.fileOptions)
  const setFileOptions = useSearchStore((state) => state.setFileOptions)
  const running = useSearchStore((state) => state.running)
  const filesScanned = useSearchStore((state) => state.filesScanned)
  const totalMatches = useSearchStore((state) => state.totalMatches)
  const truncated = useSearchStore((state) => state.truncated)
  const cancelled = useSearchStore((state) => state.cancelled)
  const error = useSearchStore((state) => state.error)
  const settings = useEditorStore((state) => state.settings)

  useEffect(() => {
    if (!open) return
    setTab(initialTab)
    setMessage('')
    initializeSearchDirectory()
    setTimeout(() => {
      queryRef.current?.focus()
      queryRef.current?.select()
    }, 0)
  }, [open, initialTab])

  useEffect(() => {
    if (!open) return
    const element = dialogRef.current
    const current = positionRef.current
    if (!element || !current) return

    const rect = element.getBoundingClientRect()
    const maxX = Math.max(8, window.innerWidth - rect.width - 8)
    const maxY = Math.max(8, window.innerHeight - 56)
    if (current.x < 8 || current.y < 8 || current.x > maxX || current.y > maxY) {
      const next = {
        x: Math.max(8, Math.min(current.x, maxX)),
        y: Math.max(8, Math.min(current.y, maxY))
      }
      positionRef.current = next
      setPosition(next)
      try {
        localStorage.setItem(FIND_POSITION_KEY, JSON.stringify(next))
      } catch {
        // Ignore storage failures.
      }
    }
  }, [open])

  if (!open) return null

  const applyPosition = (next: FindPosition): void => {
    positionRef.current = next
    setPosition(next)
  }

  const beginDrag = (event: React.PointerEvent<HTMLDivElement>): void => {
    const target = event.target as Element | null
    if (target?.closest('button, input, select, textarea, a')) return

    const element = dialogRef.current
    if (!element) return
    const rect = element.getBoundingClientRect()
    applyPosition({ x: rect.left, y: rect.top })
    dragRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      originX: rect.left,
      originY: rect.top,
      width: rect.width
    }
    setDragging(true)
    event.currentTarget.setPointerCapture(event.pointerId)
    event.preventDefault()
  }

  const moveDrag = (event: React.PointerEvent<HTMLDivElement>): void => {
    const drag = dragRef.current
    if (!drag) return
    const maxX = Math.max(8, window.innerWidth - drag.width - 8)
    const maxY = Math.max(8, window.innerHeight - 56)
    applyPosition({
      x: Math.max(8, Math.min(maxX, drag.originX + event.clientX - drag.startX)),
      y: Math.max(8, Math.min(maxY, drag.originY + event.clientY - drag.startY))
    })
  }

  const endDrag = (event: React.PointerEvent<HTMLDivElement>): void => {
    if (!dragRef.current) return
    dragRef.current = null
    setDragging(false)
    try {
      event.currentTarget.releasePointerCapture(event.pointerId)
    } catch {
      // Pointer capture may already be released.
    }
    const current = positionRef.current
    if (current) {
      try {
        localStorage.setItem(FIND_POSITION_KEY, JSON.stringify(current))
      } catch {
        // Ignore storage failures.
      }
    }
  }

  const remember = (query: string): void => {
    const current = useEditorStore.getState().settings
    if (!current || !query) return
    const history = [query, ...current.findHistory.filter((item) => item !== query)].slice(0, 30)
    void changeSettings({ findHistory: history })
  }

  const describe = (result: FindResult): void => {
    switch (result.outcome) {
      case 'empty':
        setMessage('请输入查找内容')
        break
      case 'invalid':
        setMessage('正则表达式无效')
        break
      case 'none':
        setMessage('未找到匹配项')
        break
      case 'ok':
        setMessage(
          result.count === undefined
            ? '已完成'
            : `找到 ${result.count}${result.truncated ? '+' : ''} 处`
        )
        break
    }
  }

  const doFindNext = (): void => {
    describe(findNextCurrentDoc())
  }

  const doFindPrevious = (): void => {
    describe(findPreviousCurrentDoc())
  }

  const doFindAll = (): void => {
    const result = findAllCurrentDoc()
    describe(result)
    if (result.outcome === 'ok') remember(terms.query)
  }

  const doReplace = (): void => {
    const result = replaceCurrentDoc()
    if (result.outcome === 'ok') {
      setMessage(`已替换 1 处，剩余 ${result.count ?? 0}${result.truncated ? '+' : ''} 处`)
      remember(terms.query)
    } else {
      describe(result)
    }
  }

  const doReplaceAll = (): void => {
    const result = replaceAllCurrentDoc()
    if (result.outcome === 'ok') {
      setMessage(`已替换 ${result.count ?? 0} 处`)
      remember(terms.query)
    } else {
      describe(result)
    }
  }

  const doFindInFiles = (): void => {
    if (!terms.query) {
      setMessage('请输入查找内容')
      return
    }
    setMessage('')
    remember(terms.query)
    void startFindInFiles()
  }

  const browseDirectory = async (): Promise<void> => {
    const directory = await window.api.openDirectoryDialog()
    if (directory) setFileOptions({ directory })
  }

  const history = settings?.findHistory ?? []

  return (
    <div
      ref={dialogRef}
      className={`find-dialog ${dragging ? 'dragging' : ''}`}
      style={position ? { left: position.x, top: position.y, right: 'auto' } : undefined}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          onClose()
        }
      }}
    >
      <div
        className="find-header"
        onPointerDown={beginDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div className="find-tabs">
          <span
            className="find-drag-handle"
            title="拖动查找窗口，双击复位"
            onDoubleClick={() => {
              positionRef.current = null
              setPosition(null)
              try {
                localStorage.removeItem(FIND_POSITION_KEY)
              } catch {
                // Ignore storage failures.
              }
            }}
          >
            ⠿
          </span>
          <button
            type="button"
            className={tab === 'find' ? 'active' : ''}
            onClick={() => setTab('find')}
          >
            查找
          </button>
          <button
            type="button"
            className={tab === 'replace' ? 'active' : ''}
            onClick={() => setTab('replace')}
          >
            替换
          </button>
          <button
            type="button"
            className={tab === 'files' ? 'active' : ''}
            onClick={() => setTab('files')}
          >
            在文件中查找
          </button>
        </div>
        <button type="button" className="icon-button" title="关闭" onClick={onClose}>
          ×
        </button>
      </div>

      <div className="find-body">
        <label className="field">
          <span>查找内容</span>
          <input
            ref={queryRef}
            type="text"
            list="find-history"
            value={terms.query}
            onChange={(event) => {
              setTerms({ query: event.target.value })
              setMessage('')
              clearSearchHighlights()
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                if (event.shiftKey) doFindPrevious()
                else doFindNext()
              }
            }}
            placeholder={terms.regex ? '输入 JavaScript 正则表达式' : '输入要查找的文本'}
          />
        </label>
        <datalist id="find-history">
          {history.map((item) => (
            <option key={item} value={item} />
          ))}
        </datalist>

        {tab === 'replace' ? (
          <label className="field">
            <span>替换为</span>
            <input
              type="text"
              value={terms.replace}
              onChange={(event) => {
                setTerms({ replace: event.target.value })
                setMessage('')
              }}
              placeholder="留空表示删除匹配内容"
            />
          </label>
        ) : null}

        <div className="option-row">
          <label>
            <input
              type="checkbox"
              checked={terms.caseSensitive}
              onChange={(event) => {
                setTerms({ caseSensitive: event.target.checked })
                setMessage('')
                clearSearchHighlights()
              }}
            />
            区分大小写
          </label>
          <label>
            <input
              type="checkbox"
              checked={terms.wholeWord}
              onChange={(event) => {
                setTerms({ wholeWord: event.target.checked })
                setMessage('')
                clearSearchHighlights()
              }}
            />
            全字匹配
          </label>
          <label>
            <input
              type="checkbox"
              checked={terms.regex}
              onChange={(event) => {
                setTerms({ regex: event.target.checked })
                setMessage('')
                clearSearchHighlights()
              }}
            />
            正则表达式
          </label>
        </div>

        {tab === 'files' ? (
          <>
            <label className="field">
              <span>目录</span>
              <div className="input-with-button">
                <input
                  type="text"
                  value={fileOptions.directory}
                  onChange={(event) => {
                    setFileOptions({ directory: event.target.value })
                    setMessage('')
                  }}
                  placeholder="选择要搜索的文件夹"
                />
                <button type="button" className="secondary-button" onClick={() => void browseDirectory()}>
                  浏览...
                </button>
              </div>
            </label>
            <label className="field">
              <span>文件类型</span>
              <input
                type="text"
                value={fileOptions.mask}
                onChange={(event) => setFileOptions({ mask: event.target.value })}
                placeholder="例如 *.c;*.cpp;*.h;*.md"
              />
            </label>
            <div className="option-row">
              <label>
                <input
                  type="checkbox"
                  checked={fileOptions.subdirectories}
                  onChange={(event) => setFileOptions({ subdirectories: event.target.checked })}
                />
                包含子目录
              </label>
              <label>
                <input
                  type="number"
                  min={1}
                  max={50000}
                  value={fileOptions.maxResults}
                  onChange={(event) =>
                    setFileOptions({ maxResults: Number(event.target.value) || 10000 })
                  }
                  className="number-input"
                />
                最多结果
              </label>
            </div>
            <div className="search-progress">
              {running
                ? `搜索中… 已扫描 ${filesScanned} 个文件，找到 ${totalMatches} 处`
                : totalMatches > 0 || filesScanned > 0
                  ? `已扫描 ${filesScanned} 个文件，找到 ${totalMatches}${truncated ? '+' : ''} 处${
                      cancelled ? '（已停止）' : ''
                    }`
                  : '按文件内容搜索，结果会显示在下方'}
            </div>
            {error ? <div className="form-error">{error}</div> : null}
          </>
        ) : null}

        {message ? <div className="find-message">{message}</div> : null}

        <div className="find-actions">
          {tab === 'find' ? (
            <>
              <button type="button" className="primary-button" onClick={doFindNext}>
                查找下一个
              </button>
              <button type="button" className="secondary-button" onClick={doFindPrevious}>
                查找上一个
              </button>
              <button type="button" className="secondary-button" onClick={doFindAll}>
                查找全部
              </button>
            </>
          ) : null}
          {tab === 'replace' ? (
            <>
              <button type="button" className="primary-button" onClick={doReplace}>
                替换
              </button>
              <button type="button" className="secondary-button" onClick={doReplaceAll}>
                全部替换
              </button>
              <button type="button" className="secondary-button" onClick={doFindNext}>
                查找下一个
              </button>
            </>
          ) : null}
          {tab === 'files' ? (
            <>
              <button
                type="button"
                className="primary-button"
                disabled={running}
                onClick={doFindInFiles}
              >
                查找
              </button>
              <button
                type="button"
                className="secondary-button"
                disabled={!running}
                onClick={() => void cancelFindInFiles()}
              >
                停止
              </button>
            </>
          ) : null}
          <button type="button" className="secondary-button" onClick={onClose}>
            关闭
          </button>
        </div>
      </div>
    </div>
  )
}
