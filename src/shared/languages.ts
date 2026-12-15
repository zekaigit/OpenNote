export interface LanguageInfo {
  id: string
  label: string
  extensions: string[]
  filenames?: string[]
}

export const LANGUAGES: LanguageInfo[] = [
  {
    id: 'plaintext',
    label: '纯文本',
    extensions: ['txt', 'text', 'log', 'csv', 'tsv'],
    filenames: ['makefile', 'dockerfile', 'license', 'readme']
  },
  {
    id: 'cpp',
    label: 'C / C++',
    extensions: ['c', 'h', 'cpp', 'cc', 'cxx', 'hpp', 'hxx', 'hh', 'ino']
  },
  {
    id: 'markdown',
    label: 'Markdown',
    extensions: ['md', 'markdown', 'mdown', 'mkd']
  },
  {
    id: 'javascript',
    label: 'JavaScript',
    extensions: ['js', 'jsx', 'mjs', 'cjs']
  },
  {
    id: 'typescript',
    label: 'TypeScript',
    extensions: ['ts', 'tsx', 'mts', 'cts']
  },
  {
    id: 'json',
    label: 'JSON',
    extensions: ['json', 'jsonc', 'json5', 'map']
  },
  {
    id: 'html',
    label: 'HTML',
    extensions: ['html', 'htm', 'xhtml', 'vue', 'svelte']
  },
  {
    id: 'css',
    label: 'CSS',
    extensions: ['css', 'scss', 'less']
  },
  {
    id: 'python',
    label: 'Python',
    extensions: ['py', 'pyw', 'pyi']
  },
  {
    id: 'java',
    label: 'Java',
    extensions: ['java']
  },
  {
    id: 'xml',
    label: 'XML',
    extensions: ['xml', 'svg', 'plist', 'xsl', 'xsd', 'xhtml']
  },
  {
    id: 'sql',
    label: 'SQL',
    extensions: ['sql']
  },
  {
    id: 'yaml',
    label: 'YAML',
    extensions: ['yml', 'yaml']
  },
  {
    id: 'shell',
    label: 'Shell',
    extensions: ['sh', 'bash', 'zsh', 'ksh']
  },
  {
    id: 'properties',
    label: 'INI / Properties',
    extensions: ['ini', 'conf', 'cfg', 'properties', 'env', 'editorconfig'],
    filenames: ['.editorconfig', '.gitignore', '.gitattributes', '.env']
  }
]

const LANGUAGE_MAP = new Map<string, LanguageInfo>(LANGUAGES.map((l) => [l.id, l]))

export function languageLabel(id: string): string {
  return LANGUAGE_MAP.get(id)?.label ?? '纯文本'
}

export function detectLanguageId(fileName: string): string {
  const normalized = fileName.replace(/\\/g, '/').split('/').pop()?.toLowerCase() ?? ''
  if (!normalized) return 'plaintext'
  if (normalized.startsWith('.env')) return 'properties'

  for (const language of LANGUAGES) {
    if (language.filenames?.includes(normalized)) return language.id
  }

  const dot = normalized.lastIndexOf('.')
  if (dot <= 0) return 'plaintext'
  const ext = normalized.slice(dot + 1)
  const match = LANGUAGES.find((language) => language.extensions.includes(ext))
  return match?.id ?? 'plaintext'
}
