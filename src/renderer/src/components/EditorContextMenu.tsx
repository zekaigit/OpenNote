import { useEffect } from 'react'
import type { EditorView } from '@codemirror/view'
import { getCurrentView } from '../editor/viewRegistry'
import {
  applyHighlight,
  applyTextColor,
  insertLink,
  toggleBold,
  toggleInlineCode,
  toggleItalic,
  toggleStrikethrough
} from '../editor/markdownCommands'

interface EditorContextMenuProps {
  x: number
  y: number
  onClose: () => void
}

const TEXT_COLORS = [
  { label: '红色', value: '#e11d48' },
  { label: '橙色', value: '#ea580c' },
  { label: '黄色', value: '#ca8a04' },
  { label: '绿色', value: '#16a34a' },
  { label: '蓝色', value: '#2563eb' },
  { label: '紫色', value: '#7c3aed' },
  { label: '灰色', value: '#6b7280' }
]

export function EditorContextMenu({ x, y, onClose }: EditorContextMenuProps) {
  useEffect(() => {
    const onPointerDown = (event: MouseEvent): void => {
      const target = event.target as Element | null
      if (!target?.closest('.editor-context-menu')) onClose()
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose()
    }
    const close = (): void => onClose()

    window.addEventListener('mousedown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('blur', close)
    window.addEventListener('resize', close)
    return () => {
      window.removeEventListener('mousedown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('blur', close)
      window.removeEventListener('resize', close)
    }
  }, [onClose])

  const run = (action: (view: EditorView) => void): void => {
    const view = getCurrentView()
    if (view) action(view)
    onClose()
  }

  const copySelection = (): void => {
    const view = getCurrentView()
    if (view) {
      const { from, to } = view.state.selection.main
      void window.api.copyText(view.state.sliceDoc(from, to))
    }
    onClose()
  }

  return (
    <div
      className="context-menu editor-context-menu"
      style={{ left: x, top: y }}
      onMouseDown={(event) => event.preventDefault()}
    >
      <button type="button" onClick={() => run(toggleBold)}>
        <span>加粗</span>
        <span className="menu-shortcut">Ctrl+B</span>
      </button>
      <button type="button" onClick={() => run(toggleItalic)}>
        <span>斜体</span>
        <span className="menu-shortcut">Ctrl+I</span>
      </button>
      <button type="button" onClick={() => run(toggleStrikethrough)}>
        <span>删除线</span>
        <span className="menu-shortcut">Ctrl+Shift+X</span>
      </button>
      <button type="button" onClick={() => run(toggleInlineCode)}>
        <span>行内代码</span>
        <span className="menu-shortcut">Ctrl+E</span>
      </button>
      <button type="button" onClick={() => run(insertLink)}>
        <span>插入链接</span>
        <span className="menu-shortcut">Ctrl+K</span>
      </button>

      <div className="context-separator" />
      <div className="menu-label">文字颜色</div>
      <div className="color-row">
        {TEXT_COLORS.map((color) => (
          <button
            key={color.value}
            type="button"
            className="color-swatch"
            title={color.label}
            aria-label={color.label}
            style={{ background: color.value }}
            onClick={() => run((view) => applyTextColor(view, color.value))}
          />
        ))}
      </div>
      <button type="button" onClick={() => run(applyHighlight)}>
        <span>高亮</span>
      </button>

      <div className="context-separator" />
      <button type="button" onClick={copySelection}>
        <span>复制</span>
        <span className="menu-shortcut">Ctrl+C</span>
      </button>
    </div>
  )
}
