import MarkdownIt from 'markdown-it'
import anchor from 'markdown-it-anchor'
import footnote from 'markdown-it-footnote'
import taskLists from 'markdown-it-task-lists'
import hljs from 'highlight.js/lib/common'
import type { MarkdownReadingStyle, ThemeId } from '@shared/types'
import { buildHtmlPreviewDocument } from './htmlPreviewDocument'
import { markdownPreviewStyles } from './markdownPreviewStyles'

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function slugifyHeading(text: string): string {
  const slug = text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '')
  return slug || 'section'
}

function highlightCode(code: string, language: string | undefined): string {
  const lang = (language || '').trim().split(/\s+/)[0]
  if (lang && hljs.getLanguage(lang)) {
    try {
      return hljs.highlight(code, { language: lang, ignoreIllegals: true }).value
    } catch {
      // Fall through to escaped plain text.
    }
  }
  return escapeHtml(code)
}

const markdown = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: false,
  breaks: false
})

markdown.use(taskLists, { enabled: false })
markdown.use(anchor, { slugify: slugifyHeading })
markdown.use(footnote)

// Emit the 0-based Markdown source line for each block so the preview can be
// mapped back to the editor during synchronized scrolling.
const SOURCE_LINE_BLOCKS = new Set([
  'paragraph_open',
  'heading_open',
  'blockquote_open',
  'bullet_list_open',
  'ordered_list_open',
  'list_item_open',
  'table_open',
  'tr_open'
])

markdown.core.ruler.push('opennote_source_lines', (state) => {
  for (const token of state.tokens) {
    if (!token.map || token.nesting < 0 || !SOURCE_LINE_BLOCKS.has(token.type)) continue
    token.attrSet('data-source-line', String(token.map[0]))
  }
})

markdown.renderer.rules.fence = (tokens, index) => {
  const token = tokens[index]
  const language = (token.info || '').trim().split(/\s+/)[0]
  return `<pre class="hljs" data-source-line="${token.map?.[0] ?? 0}"><code>${highlightCode(
    token.content,
    language
  )}</code></pre>\n`
}

markdown.renderer.rules.code_block = (tokens, index) => {
  const token = tokens[index]
  return `<pre class="hljs" data-source-line="${token.map?.[0] ?? 0}"><code>${escapeHtml(
    token.content
  )}</code></pre>\n`
}

markdown.renderer.rules.hr = (tokens, index) => {
  return `<hr data-source-line="${tokens[index].map?.[0] ?? 0}">\n`
}

const defaultLinkOpen =
  markdown.renderer.rules.link_open ??
  ((tokens, index, options, _env, self) => self.renderToken(tokens, index, options))

markdown.renderer.rules.link_open = (tokens, index, options, env, self) => {
  tokens[index].attrSet('rel', 'noreferrer noopener')
  return defaultLinkOpen(tokens, index, options, env, self)
}

export function renderMarkdown(text: string): string {
  return markdown.render(text)
}

export function buildMarkdownPreviewDocument(
  text: string,
  filePath: string | null,
  theme: ThemeId,
  style: MarkdownReadingStyle = 'github'
): string {
  const body = renderMarkdown(text)
  const document = `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>${markdownPreviewStyles(
    theme,
    style
  )}</style></head><body><article class="markdown-body">${body}</article></body></html>`
  return buildHtmlPreviewDocument(document, filePath)
}
