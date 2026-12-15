import type { EditorView } from '@codemirror/view'

interface LineChange {
  from: number
  to?: number
  insert: string
}

function selectedText(view: EditorView): string {
  const range = view.state.selection.main
  return view.state.sliceDoc(range.from, range.to)
}

function selectedLines(view: EditorView) {
  const doc = view.state.doc
  const { from, to } = view.state.selection.main
  const first = doc.lineAt(from)
  const last = doc.lineAt(to)
  const lines = []
  for (let number = first.number; number <= last.number; number++) {
    lines.push(doc.line(number))
  }
  return lines
}

function wrapSelection(
  view: EditorView,
  before: string,
  after: string,
  placeholder: string
): void {
  const { from, to } = view.state.selection.main
  const text = selectedText(view) || placeholder
  const insert = before + text + after
  const start = from + before.length
  view.dispatch({
    changes: { from, to, insert },
    selection: { anchor: start, head: start + text.length },
    scrollIntoView: true
  })
  view.focus()
}

export function insertText(view: EditorView, text: string): void {
  const { from, to } = view.state.selection.main
  view.dispatch({
    changes: { from, to, insert: text },
    selection: { anchor: from + text.length },
    scrollIntoView: true
  })
  view.focus()
}

function escapeHtmlText(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function wrapHtmlSelection(view: EditorView, before: string, after: string): void {
  const { from, to } = view.state.selection.main
  if (from === to) return
  const text = escapeHtmlText(selectedText(view))
  const insert = before + text + after
  const start = from + before.length
  view.dispatch({
    changes: { from, to, insert },
    selection: { anchor: start, head: start + text.length },
    scrollIntoView: true
  })
  view.focus()
}

export function applyTextColor(view: EditorView, color: string): void {
  wrapHtmlSelection(view, `<span style="color:${color}">`, '</span>')
}

export function applyHighlight(view: EditorView): void {
  wrapHtmlSelection(view, '<mark>', '</mark>')
}

export function toggleBold(view: EditorView): void {
  wrapSelection(view, '**', '**', '粗体')
}

export function toggleItalic(view: EditorView): void {
  wrapSelection(view, '*', '*', '斜体')
}

export function toggleStrikethrough(view: EditorView): void {
  wrapSelection(view, '~~', '~~', '删除线')
}

export function toggleInlineCode(view: EditorView): void {
  wrapSelection(view, '`', '`', '行内代码')
}

export function insertLink(view: EditorView): void {
  const { from, to } = view.state.selection.main
  const label = selectedText(view) || '链接文字'
  const url = 'https://'
  const insert = `[${label}](${url})`
  const urlStart = from + 1 + label.length + 2
  view.dispatch({
    changes: { from, to, insert },
    selection: { anchor: urlStart, head: urlStart + url.length },
    scrollIntoView: true
  })
  view.focus()
}

export function insertImage(view: EditorView): void {
  const { from, to } = view.state.selection.main
  const alt = selectedText(view) || '图片描述'
  const path = '图片路径'
  const insert = `![${alt}](${path})`
  const pathStart = from + 2 + alt.length + 2
  view.dispatch({
    changes: { from, to, insert },
    selection: { anchor: pathStart, head: pathStart + path.length },
    scrollIntoView: true
  })
  view.focus()
}

export function insertCodeBlock(view: EditorView): void {
  const { from, to } = view.state.selection.main
  const selected = selectedText(view)

  if (selected) {
    const insert = '```\n' + selected + '\n```'
    view.dispatch({
      changes: { from, to, insert },
      selection: { anchor: from + 4, head: from + 4 + selected.length },
      scrollIntoView: true
    })
  } else {
    const insert = '```\n\n```'
    view.dispatch({
      changes: { from, to, insert },
      selection: { anchor: from + 4 },
      scrollIntoView: true
    })
  }
  view.focus()
}

export function insertTable(view: EditorView): void {
  const { from, to } = view.state.selection.main
  const table = ['| 列 1 | 列 2 |', '| --- | --- |', '| 单元格 | 单元格 |'].join('\n')
  view.dispatch({
    changes: { from, to, insert: table },
    selection: { anchor: from + 2, head: from + 5 },
    scrollIntoView: true
  })
  view.focus()
}

export function toggleHeading(view: EditorView, level: number): void {
  const lines = selectedLines(view).filter((line) => line.text.trim().length > 0)
  if (lines.length === 0) return

  const prefix = '#'.repeat(level) + ' '
  const allSame = lines.every((line) => new RegExp(`^#{${level}}\\s+`).test(line.text))
  const changes: LineChange[] = lines.map((line) => {
    const existing = line.text.match(/^#{1,6}\s+/)?.[0].length ?? 0
    return allSame
      ? { from: line.from, to: line.from + existing, insert: '' }
      : { from: line.from, to: line.from + existing, insert: prefix }
  })

  view.dispatch({ changes, scrollIntoView: true })
  view.focus()
}

export function toggleQuote(view: EditorView): void {
  toggleLinePrefix(view, '> ')
}

export function toggleBulletList(view: EditorView): void {
  toggleLinePrefix(view, '- ')
}

export function toggleOrderedList(view: EditorView): void {
  toggleLinePrefix(view, '1. ')
}

function toggleLinePrefix(view: EditorView, prefix: string): void {
  const lines = selectedLines(view).filter((line) => line.text.trim().length > 0)
  if (lines.length === 0) return

  const allHave = lines.every((line) => line.text.startsWith(prefix))
  const changes: LineChange[] = lines.map((line) =>
    allHave
      ? { from: line.from, to: line.from + prefix.length, insert: '' }
      : { from: line.from, insert: prefix }
  )

  view.dispatch({ changes, scrollIntoView: true })
  view.focus()
}

export function toggleTaskList(view: EditorView): void {
  const lines = selectedLines(view).filter((line) => line.text.trim().length > 0)
  if (lines.length === 0) return

  const taskPattern = /^[-*+]\s+\[[ xX]\]\s+/
  const bulletPattern = /^[-*+]\s+/
  const allTasks = lines.every((line) => taskPattern.test(line.text))
  const changes: LineChange[] = lines.map((line) => {
    if (allTasks) {
      const length = line.text.match(taskPattern)?.[0].length ?? 0
      return { from: line.from, to: line.from + length, insert: '' }
    }
    const bulletLength = line.text.match(bulletPattern)?.[0].length ?? 0
    return { from: line.from, to: line.from + bulletLength, insert: '- [ ] ' }
  })

  view.dispatch({ changes, scrollIntoView: true })
  view.focus()
}
