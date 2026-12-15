import type { MarkdownReadingStyle, ThemeId } from '@shared/types'

interface PreviewColors {
  bg: string
  text: string
  muted: string
  border: string
  link: string
  codeBg: string
  quoteBg: string
  quoteBorder: string
  tableHead: string
  tableAlt: string
  markBg: string
  markText: string
  hljsComment: string
  hljsKeyword: string
  hljsString: string
  hljsNumber: string
  hljsTitle: string
  hljsVar: string
  hljsType: string
  hljsMeta: string
  hljsDeletionBg: string
  hljsDeletionFg: string
  hljsAdditionBg: string
  hljsAdditionFg: string
}

interface ReadingTypography {
  bodyFont: string
  headingFont: string
  fontSize: string
  lineHeight: string
  maxWidth: string
  padding: string
  paragraphMargin: string
  h1Size: string
  h2Size: string
  h3Size: string
  h4Size: string
  h5Size: string
}

const SANS_FONT =
  "'Segoe UI', 'Microsoft YaHei', 'PingFang SC', system-ui, sans-serif"
const SERIF_FONT =
  "'Noto Serif SC', 'Source Han Serif SC', 'Songti SC', SimSun, 'Times New Roman', serif"
const MAGAZINE_FONT =
  "Charter, Georgia, 'Noto Serif SC', 'Source Han Serif SC', 'Songti SC', serif"

const LIGHT: PreviewColors = {
  bg: '#ffffff',
  text: '#24292f',
  muted: '#57606a',
  border: '#d0d7de',
  link: '#0969da',
  codeBg: '#f6f8fa',
  quoteBg: '#f6f8fa',
  quoteBorder: '#d0d7de',
  tableHead: '#f6f8fa',
  tableAlt: '#f6f8fa',
  markBg: '#fff3c4',
  markText: '#24292f',
  hljsComment: '#6e7781',
  hljsKeyword: '#cf222e',
  hljsString: '#0a3069',
  hljsNumber: '#0550ae',
  hljsTitle: '#8250df',
  hljsVar: '#953800',
  hljsType: '#0550ae',
  hljsMeta: '#57606a',
  hljsDeletionBg: '#ffebe9',
  hljsDeletionFg: '#82071e',
  hljsAdditionBg: '#dafbe1',
  hljsAdditionFg: '#116329'
}

const EYE_CARE: PreviewColors = {
  bg: '#f7f9f2',
  text: '#2d372d',
  muted: '#687366',
  border: '#d4deca',
  link: '#3f7d52',
  codeBg: '#edf2e6',
  quoteBg: '#eff4e9',
  quoteBorder: '#c5d3b9',
  tableHead: '#edf2e6',
  tableAlt: '#f9fbf5',
  markBg: '#e8edc9',
  markText: '#2d372d',
  hljsComment: '#77816f',
  hljsKeyword: '#8a4b3c',
  hljsString: '#4f6b3a',
  hljsNumber: '#8a6420',
  hljsTitle: '#5f4a7a',
  hljsVar: '#8a5a2b',
  hljsType: '#3d6570',
  hljsMeta: '#687366',
  hljsDeletionBg: '#f3e0dc',
  hljsDeletionFg: '#7a2e22',
  hljsAdditionBg: '#e4efd9',
  hljsAdditionFg: '#3f5f2a'
}

const DARK: PreviewColors = {
  bg: '#1b1e24',
  text: '#d8dee9',
  muted: '#8b949e',
  border: '#2b3038',
  link: '#6ea8fe',
  codeBg: '#252a32',
  quoteBg: '#20252c',
  quoteBorder: '#3b424c',
  tableHead: '#252a32',
  tableAlt: '#1e2228',
  markBg: '#5c4b00',
  markText: '#f5e6a8',
  hljsComment: '#8b949e',
  hljsKeyword: '#ff7b72',
  hljsString: '#a5d6ff',
  hljsNumber: '#79c0ff',
  hljsTitle: '#d2a8ff',
  hljsVar: '#ffa657',
  hljsType: '#79c0ff',
  hljsMeta: '#8b949e',
  hljsDeletionBg: '#4c1d1d',
  hljsDeletionFg: '#ffdcd7',
  hljsAdditionBg: '#1a3a24',
  hljsAdditionFg: '#b7f7c8'
}

const BOOK_LIGHT: Partial<PreviewColors> = {
  bg: '#fbfaf6',
  text: '#2f2b26',
  muted: '#7a7468',
  border: '#e6e0d4',
  link: '#8a5a2b',
  codeBg: '#f3efe6',
  quoteBg: '#f7f3ea',
  quoteBorder: '#c9bca6',
  tableHead: '#f3efe6',
  tableAlt: '#faf7f0',
  markBg: '#f3e6c8',
  markText: '#2f2b26',
  hljsComment: '#8a8377',
  hljsKeyword: '#a03d2d',
  hljsString: '#5f6f3a',
  hljsNumber: '#7a5a1e',
  hljsTitle: '#6a4a8a',
  hljsVar: '#8a5a2b',
  hljsType: '#3f5f6f',
  hljsMeta: '#7a7468',
  hljsDeletionBg: '#fbe9e7',
  hljsDeletionFg: '#7a2e22',
  hljsAdditionBg: '#eaf3e3',
  hljsAdditionFg: '#3f5f2a'
}

const EYE_CARE_BOOK: Partial<PreviewColors> = {
  bg: '#f6f8ef',
  text: '#2c352b',
  muted: '#727c6b',
  border: '#dbe3d1',
  link: '#3f7d52',
  codeBg: '#edf2e5',
  quoteBg: '#f1f5e9',
  quoteBorder: '#c7d3ba',
  tableHead: '#edf2e5',
  tableAlt: '#f8faf2',
  markBg: '#e8edc9',
  markText: '#2c352b'
}

const EYE_CARE_MAGAZINE: Partial<PreviewColors> = {
  bg: '#f8faf3',
  text: '#263026',
  muted: '#687366',
  border: '#d9e2cf',
  link: '#2f6b45',
  codeBg: '#eef3e7',
  quoteBg: '#f1f5eb',
  quoteBorder: '#2f6b45',
  tableHead: '#eef3e7',
  tableAlt: '#fafcf5',
  markBg: '#e8edc9',
  markText: '#263026'
}

const BOOK_DARK: Partial<PreviewColors> = {
  bg: '#1c1b18',
  text: '#ddd6c8',
  muted: '#a49c8d',
  border: '#3b3831',
  link: '#d8a76a',
  codeBg: '#282621',
  quoteBg: '#24221d',
  quoteBorder: '#4a453a',
  tableHead: '#282621',
  tableAlt: '#211f1b',
  markBg: '#4a3f24',
  markText: '#f0e6cf',
  hljsComment: '#8e8779',
  hljsKeyword: '#e58a7a',
  hljsString: '#b8c98a',
  hljsNumber: '#e0b66a',
  hljsTitle: '#c9a7ff',
  hljsVar: '#e0a36a',
  hljsType: '#9cc7d8',
  hljsMeta: '#a49c8d',
  hljsDeletionBg: '#3a2320',
  hljsDeletionFg: '#ffd7d0',
  hljsAdditionBg: '#22301c',
  hljsAdditionFg: '#cfe8bd'
}

const MAGAZINE_LIGHT: Partial<PreviewColors> = {
  bg: '#ffffff',
  text: '#171717',
  muted: '#6b7280',
  border: '#e5e7eb',
  link: '#1a8917',
  codeBg: '#f6f8fa',
  quoteBg: '#fafafa',
  quoteBorder: '#1a8917',
  tableHead: '#f6f8fa',
  tableAlt: '#fafafa',
  markBg: '#fef3c7',
  markText: '#171717'
}

const MAGAZINE_DARK: Partial<PreviewColors> = {
  bg: '#121212',
  text: '#e8e8e8',
  muted: '#a3a3a3',
  border: '#333333',
  link: '#4ade80',
  codeBg: '#1e1e1e',
  quoteBg: '#171717',
  quoteBorder: '#4ade80',
  tableHead: '#1e1e1e',
  tableAlt: '#181818',
  markBg: '#4a3c12',
  markText: '#f5e6a8'
}

const TYPOGRAPHY: Record<MarkdownReadingStyle, ReadingTypography> = {
  github: {
    bodyFont: SANS_FONT,
    headingFont: SANS_FONT,
    fontSize: '15px',
    lineHeight: '1.75',
    maxWidth: '1100px',
    padding: '28px 34px 80px',
    paragraphMargin: '0 0 1em',
    h1Size: '2em',
    h2Size: '1.5em',
    h3Size: '1.25em',
    h4Size: '1.05em',
    h5Size: '0.95em'
  },
  book: {
    bodyFont: SERIF_FONT,
    headingFont: SERIF_FONT,
    fontSize: '18px',
    lineHeight: '1.95',
    maxWidth: '760px',
    padding: '44px 52px 96px',
    paragraphMargin: '0.35em 0',
    h1Size: '1.8em',
    h2Size: '1.35em',
    h3Size: '1.15em',
    h4Size: '1.03em',
    h5Size: '0.95em'
  },
  magazine: {
    bodyFont: MAGAZINE_FONT,
    headingFont: SANS_FONT,
    fontSize: '19px',
    lineHeight: '1.8',
    maxWidth: '780px',
    padding: '40px 56px 96px',
    paragraphMargin: '1.1em 0',
    h1Size: '2.6em',
    h2Size: '1.55em',
    h3Size: '1.25em',
    h4Size: '1.08em',
    h5Size: '0.98em'
  }
}

function colorsFor(theme: ThemeId, style: MarkdownReadingStyle): PreviewColors {
  const base = theme === 'dark' ? DARK : theme === 'eye-care' ? EYE_CARE : LIGHT
  if (style === 'book') {
    const overrides =
      theme === 'dark' ? BOOK_DARK : theme === 'eye-care' ? EYE_CARE_BOOK : BOOK_LIGHT
    return { ...base, ...overrides }
  }
  if (style === 'magazine') {
    const overrides =
      theme === 'dark'
        ? MAGAZINE_DARK
        : theme === 'eye-care'
          ? EYE_CARE_MAGAZINE
          : MAGAZINE_LIGHT
    return { ...base, ...overrides }
  }
  return base
}

function styleExtras(style: MarkdownReadingStyle, c: PreviewColors): string {
  if (style === 'book') {
    return `
.markdown-body { text-align: left; }
.markdown-body > p {
  text-align: justify;
  text-justify: inter-ideograph;
  text-indent: 2em;
}
.markdown-body blockquote p { text-align: justify; }
.markdown-body h1 {
  margin-top: 2em;
  padding-bottom: 0;
  border-bottom: none;
  text-align: center;
}
.markdown-body h2 { border-bottom: 1px solid ${c.border}; }
.markdown-body blockquote { background: transparent; }
.markdown-body img { display: block; margin: 1.4em auto; }
.markdown-body table { font-size: 0.92em; }
`
  }

  if (style === 'magazine') {
    return `
.markdown-body > p:first-of-type { font-size: 1.08em; color: ${c.text}; }
.markdown-body h1 {
  padding-bottom: 0;
  border-bottom: none;
  letter-spacing: -0.02em;
}
.markdown-body h2 {
  padding-bottom: 0;
  border-bottom: none;
}
.markdown-body h2::after {
  content: '';
  display: block;
  width: 52px;
  height: 3px;
  margin-top: 0.3em;
  border-radius: 2px;
  background: ${c.link};
}
.markdown-body blockquote {
  border-left-width: 4px;
  background: transparent;
  font-size: 1.08em;
}
.markdown-body img { border-radius: 8px; }
`
  }

  return ''
}

/**
 * Three reading typographies:
 * - github: compact technical documentation, sans-serif.
 * - book: Chinese long-form reading, serif, wide leading and first-line indent.
 * - magazine: editorial layout, larger serif body with sans headings and accent rules.
 */
export function markdownPreviewStyles(
  theme: ThemeId,
  style: MarkdownReadingStyle = 'github'
): string {
  const c = colorsFor(theme, style)
  const t = TYPOGRAPHY[style]
  const colorScheme = theme === 'dark' ? 'dark' : 'light'

  return `
:root {
  color-scheme: ${colorScheme};
  --body-font: ${t.bodyFont};
  --heading-font: ${t.headingFont};
  --font-size: ${t.fontSize};
  --line-height: ${t.lineHeight};
  --max-width: ${t.maxWidth};
  --content-padding: ${t.padding};
  --p-margin: ${t.paragraphMargin};
  --h1-size: ${t.h1Size};
  --h2-size: ${t.h2Size};
  --h3-size: ${t.h3Size};
  --h4-size: ${t.h4Size};
  --h5-size: ${t.h5Size};
}
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: ${c.bg}; color: ${c.text}; }
body {
  font-family: var(--body-font);
  font-size: var(--font-size);
  line-height: var(--line-height);
  -webkit-font-smoothing: antialiased;
}
.markdown-body {
  max-width: var(--max-width);
  margin: 0 auto;
  padding: var(--content-padding);
  word-wrap: break-word;
}
h1, h2, h3, h4, h5, h6 {
  margin: 1.6em 0 0.6em;
  font-family: var(--heading-font);
  font-weight: 600;
  line-height: 1.3;
  scroll-margin-top: 12px;
}
h1 {
  font-size: var(--h1-size);
  padding-bottom: 0.3em;
  border-bottom: 1px solid ${c.border};
}
h2 {
  font-size: var(--h2-size);
  padding-bottom: 0.3em;
  border-bottom: 1px solid ${c.border};
}
h3 { font-size: var(--h3-size); }
h4 { font-size: var(--h4-size); }
h5, h6 { font-size: var(--h5-size); color: ${c.muted}; }
p { margin: var(--p-margin); }
ul, ol, table, pre, blockquote, details { margin: 0 0 1em; }
a { color: ${c.link}; text-decoration: none; }
a:hover { text-decoration: underline; }
ul, ol { padding-left: 1.8em; }
li + li { margin-top: 0.25em; }
li > p { margin: 0.25em 0; }
blockquote {
  margin-left: 0;
  margin-right: 0;
  padding: 0.2em 1em;
  color: ${c.muted};
  border-left: 4px solid ${c.quoteBorder};
  background: ${c.quoteBg};
}
code {
  font-family: Consolas, 'Cascadia Mono', 'Courier New', monospace;
  font-size: 0.9em;
  padding: 0.15em 0.35em;
  border-radius: 4px;
  background: ${c.codeBg};
}
pre {
  position: relative;
  padding: 14px 16px;
  overflow: auto;
  border-radius: 8px;
  background: ${c.codeBg};
  line-height: 1.55;
}
pre code {
  padding: 0;
  border-radius: 0;
  background: transparent;
  font-size: 0.88em;
}
.code-copy-button {
  position: absolute;
  top: 6px;
  right: 8px;
  padding: 2px 7px;
  border: 1px solid ${c.border};
  border-radius: 4px;
  background: ${c.codeBg};
  color: ${c.muted};
  font-family: inherit;
  font-size: 11px;
  line-height: 1.4;
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.15s;
}
pre:hover .code-copy-button,
.code-copy-button:focus-visible {
  opacity: 1;
}
.code-copy-button:hover {
  border-color: ${c.link};
  color: ${c.text};
}
table {
  display: block;
  width: 100%;
  overflow: auto;
  border-collapse: collapse;
}
th, td {
  padding: 6px 12px;
  border: 1px solid ${c.border};
}
th { background: ${c.tableHead}; font-weight: 600; }
tr:nth-child(2n) { background: ${c.tableAlt}; }
img { max-width: 100%; height: auto; border-radius: 4px; }
hr { height: 1px; margin: 2em 0; border: 0; background: ${c.border}; }
.footnote-ref { font-size: 0.85em; }
.footnote-ref a { padding: 0 2px; }
.footnotes {
  margin-top: 2.4em;
  padding-top: 1em;
  border-top: 1px solid ${c.border};
  color: ${c.muted};
  font-size: 0.9em;
}
.footnotes-list { padding-left: 1.4em; }
.footnote-item { margin: 0.25em 0; }
.footnote-backref { margin-left: 0.35em; text-decoration: none; }
input[type='checkbox'] { margin-right: 6px; vertical-align: middle; }
.task-list-item { list-style: none; }
.task-list-item input { margin-left: -1.35em; margin-right: 0.4em; }
.contains-task-list { padding-left: 1.8em; }
kbd {
  padding: 2px 5px;
  border: 1px solid ${c.border};
  border-bottom-width: 2px;
  border-radius: 4px;
  background: ${c.codeBg};
  font-family: Consolas, 'Cascadia Mono', monospace;
  font-size: 0.85em;
}
details {
  padding: 8px 12px;
  border: 1px solid ${c.border};
  border-radius: 6px;
}
summary { cursor: pointer; font-weight: 600; }
mark {
  padding: 0 2px;
  border-radius: 2px;
  background: ${c.markBg};
  color: ${c.markText};
}

.hljs { color: ${c.text}; background: transparent; }
.hljs-comment, .hljs-quote { color: ${c.hljsComment}; font-style: italic; }
.hljs-keyword, .hljs-selector-tag, .hljs-literal, .hljs-doctag, .hljs-name {
  color: ${c.hljsKeyword};
}
.hljs-string, .hljs-attr, .hljs-template-tag, .hljs-regexp {
  color: ${c.hljsString};
}
.hljs-number, .hljs-built_in, .hljs-symbol, .hljs-bullet {
  color: ${c.hljsNumber};
}
.hljs-title, .hljs-section, .hljs-function .hljs-title {
  color: ${c.hljsTitle};
}
.hljs-variable, .hljs-template-variable, .hljs-attribute {
  color: ${c.hljsVar};
}
.hljs-type, .hljs-class .hljs-title { color: ${c.hljsType}; }
.hljs-meta, .hljs-selector-id, .hljs-selector-class {
  color: ${c.hljsMeta};
}
.hljs-deletion { color: ${c.hljsDeletionFg}; background: ${c.hljsDeletionBg}; }
.hljs-addition { color: ${c.hljsAdditionFg}; background: ${c.hljsAdditionBg}; }

${styleExtras(style, c)}

@media (max-width: 700px) {
  .markdown-body { padding: 20px 20px 56px; }
}
`
}
