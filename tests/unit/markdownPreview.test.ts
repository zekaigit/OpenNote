import { describe, expect, it } from 'vitest'
import {
  buildMarkdownPreviewDocument,
  renderMarkdown
} from '../../src/renderer/src/preview/markdown'
import { markdownPreviewStyles } from '../../src/renderer/src/preview/markdownPreviewStyles'

describe('renderMarkdown', () => {
  it('renders headings, emphasis, tables and task lists', () => {
    const html = renderMarkdown(
      '# Title\n\n**bold**\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n\n- [x] done\n- [ ] todo\n'
    )
    expect(html).toContain('id="title"')
    expect(html).toContain('data-source-line="0"')
    expect(html).toContain('>Title</h1>')
    expect(html).toContain('<strong>bold</strong>')
    expect(html).toContain('<table data-source-line=')
    expect(html).toContain('type="checkbox"')
    expect(html).toContain('checked')
    expect(html).toContain('task-list-item')
  })

  it('highlights fenced code', () => {
    const html = renderMarkdown('```js\nconst answer = 42\n```')
    expect(html).toContain('<pre class="hljs" data-source-line="0"><code>')
    expect(html).toContain('hljs-keyword')
    expect(html).toContain('hljs-number')
  })

  it('annotates blocks with their source line for scroll sync', () => {
    const html = renderMarkdown('# Title\n\nIntro\n\n- one\n- two\n\n```js\nlet a = 1\n```\n')
    expect(html).toContain('data-source-line="0">Title</h1>')
    expect(html).toContain('data-source-line="2">Intro</p>')
    expect(html).toContain('data-source-line="4"')
    expect(html).toContain('<pre class="hljs" data-source-line="7"><code>')
  })

  it('adds unique IDs to headings including Chinese titles', () => {
    const html = renderMarkdown(`## 中文 标题

## 中文 标题
`)
    expect(html).toContain('id="中文-标题"')
    expect(html).toContain('id="中文-标题-1"')
  })

  it('renders footnotes', () => {
    const html = renderMarkdown(`正文[^1]

[^1]: 这是一条脚注
`)
    expect(html).toContain('footnote-ref')
    expect(html).toContain('class="footnotes"')
    expect(html).toContain('这是一条脚注')
  })

  it('keeps raw HTML for the sandboxed preview', () => {
    const html = renderMarkdown('<script>document.body.dataset.x="1"</script>')
    expect(html).toContain('<script>')
  })

  it('linkifies URLs', () => {
    const html = renderMarkdown('see https://example.com')
    expect(html).toContain('href="https://example.com"')
  })
})

describe('buildMarkdownPreviewDocument', () => {
  it('wraps markdown in the sandboxed preview document', () => {
    const doc = buildMarkdownPreviewDocument('# Hello', 'C:\\work\\note.md', 'dark')
    expect(doc).toContain('<!doctype html>')
    expect(doc).toContain('<base href="file:///C:/work/">')
    expect(doc).toContain('Content-Security-Policy')
    expect(doc).toContain('<article class="markdown-body"><h1 id="hello" tabindex="-1"')
    expect(doc).toContain('data-source-line="0">Hello</h1>')
    expect(doc).toContain('color-scheme: dark')
  })

  it('uses light styles and omits base for untitled documents', () => {
    const doc = buildMarkdownPreviewDocument('# Hello', null, 'light')
    expect(doc).toContain('color-scheme: light')
    expect(doc).not.toContain('<base ')
  })
})

describe('markdownPreviewStyles', () => {
  it('includes token and table styles for every theme', () => {
    expect(markdownPreviewStyles('light')).toContain('.hljs-keyword')
    expect(markdownPreviewStyles('eye-care')).toContain('background: #f7f9f2')
    expect(markdownPreviewStyles('eye-care')).toContain('color-scheme: light')
    expect(markdownPreviewStyles('dark')).toContain('background: #1b1e24')
    expect(markdownPreviewStyles('dark')).toContain('color-scheme: dark')
  })

  it('keeps the eye-care paper tone for book and magazine styles', () => {
    expect(markdownPreviewStyles('eye-care', 'book')).toContain('background: #f6f8ef')
    expect(markdownPreviewStyles('eye-care', 'magazine')).toContain('background: #f8faf3')
  })

  it('provides three distinct reading typographies', () => {
    const github = markdownPreviewStyles('light', 'github')
    expect(github).toContain('--max-width: 1100px')
    expect(github).toContain('--font-size: 15px')

    const book = markdownPreviewStyles('light', 'book')
    expect(book).toContain("--body-font: 'Noto Serif SC'")
    expect(book).toContain('--line-height: 1.95')
    expect(book).toContain('text-indent: 2em')
    expect(book).toContain('background: #fbfaf6')

    const magazine = markdownPreviewStyles('light', 'magazine')
    expect(magazine).toContain('--max-width: 780px')
    expect(magazine).toContain('--font-size: 19px')
    expect(magazine).toContain('h2::after')
    expect(magazine).toContain('background: #1a8917')
  })

  it('uses the requested style in the preview document', () => {
    const doc = buildMarkdownPreviewDocument('# Hi', null, 'light', 'book')
    expect(doc).toContain('--line-height: 1.95')
    expect(doc).toContain('text-indent: 2em')
  })
})
