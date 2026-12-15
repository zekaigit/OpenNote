import type { EditorView } from '@codemirror/view'
import { getCurrentView } from '../editor/viewRegistry'
import {
  insertCodeBlock,
  insertImage,
  insertLink,
  insertTable,
  toggleBold,
  toggleBulletList,
  toggleHeading,
  toggleInlineCode,
  toggleItalic,
  toggleOrderedList,
  toggleQuote,
  toggleStrikethrough,
  toggleTaskList
} from '../editor/markdownCommands'

interface ToolbarAction {
  label: string
  title: string
  className?: string
  run: (view: EditorView) => void
}

const ACTIONS: (ToolbarAction | 'separator')[] = [
  { label: 'B', title: '粗体 (Ctrl+B)', className: 'md-bold', run: toggleBold },
  { label: 'I', title: '斜体 (Ctrl+I)', className: 'md-italic', run: toggleItalic },
  { label: 'S', title: '删除线 (Ctrl+Shift+X)', className: 'md-strike', run: toggleStrikethrough },
  { label: '</>', title: '行内代码 (Ctrl+E)', run: toggleInlineCode },
  { label: 'H2', title: '二级标题', run: (view) => toggleHeading(view, 2) },
  'separator',
  { label: '链接', title: '插入链接 (Ctrl+K)', run: insertLink },
  { label: '图片', title: '插入图片', run: insertImage },
  { label: '代码块', title: '插入代码块', run: insertCodeBlock },
  { label: '表格', title: '插入表格', run: insertTable },
  'separator',
  { label: '引用', title: '引用', run: toggleQuote },
  { label: '• 列表', title: '无序列表', run: toggleBulletList },
  { label: '1. 列表', title: '有序列表', run: toggleOrderedList },
  { label: '☑ 任务', title: '任务列表', run: toggleTaskList }
]

export function MarkdownToolbar() {
  const run = (action: ToolbarAction): void => {
    const view = getCurrentView()
    if (view) action.run(view)
  }

  return (
    <div className="markdown-toolbar" role="toolbar" aria-label="Markdown 格式工具">
      {ACTIONS.map((action, index) =>
        action === 'separator' ? (
          <span className="toolbar-separator" key={`separator-${index}`} />
        ) : (
          <button
            key={action.title}
            type="button"
            className={action.className}
            title={action.title}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => run(action)}
          >
            {action.label}
          </button>
        )
      )}
    </div>
  )
}
