import { Prec } from '@codemirror/state'
import type { Extension } from '@codemirror/state'
import { keymap } from '@codemirror/view'
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete'
import { LanguageDescription, LanguageSupport, StreamLanguage } from '@codemirror/language'
import { cpp } from '@codemirror/lang-cpp'
import { css } from '@codemirror/lang-css'
import { html } from '@codemirror/lang-html'
import { java } from '@codemirror/lang-java'
import { javascript } from '@codemirror/lang-javascript'
import { json } from '@codemirror/lang-json'
import { markdown } from '@codemirror/lang-markdown'
import { python } from '@codemirror/lang-python'
import { sql } from '@codemirror/lang-sql'
import { xml } from '@codemirror/lang-xml'
import { yaml } from '@codemirror/lang-yaml'
import { shell } from '@codemirror/legacy-modes/mode/shell'
import { properties } from '@codemirror/legacy-modes/mode/properties'
import {
  insertLink,
  toggleBold,
  toggleInlineCode,
  toggleItalic,
  toggleStrikethrough
} from './markdownCommands'

const markdownCodeLanguages = [
  LanguageDescription.of({
    name: 'C/C++',
    alias: ['c', 'h', 'cpp', 'cc', 'cxx', 'hpp', 'hxx', 'hh'],
    load: async () => (await import('@codemirror/lang-cpp')).cpp()
  }),
  LanguageDescription.of({
    name: 'JavaScript',
    alias: ['js', 'jsx', 'mjs', 'cjs', 'javascript'],
    load: async () => (await import('@codemirror/lang-javascript')).javascript({ jsx: true })
  }),
  LanguageDescription.of({
    name: 'TypeScript',
    alias: ['ts', 'tsx', 'typescript'],
    load: async () =>
      (await import('@codemirror/lang-javascript')).javascript({ typescript: true, jsx: true })
  }),
  LanguageDescription.of({
    name: 'Python',
    alias: ['py', 'python'],
    load: async () => (await import('@codemirror/lang-python')).python()
  }),
  LanguageDescription.of({
    name: 'Java',
    alias: ['java'],
    load: async () => (await import('@codemirror/lang-java')).java()
  }),
  LanguageDescription.of({
    name: 'HTML',
    alias: ['html', 'htm'],
    load: async () => (await import('@codemirror/lang-html')).html()
  }),
  LanguageDescription.of({
    name: 'CSS',
    alias: ['css', 'scss', 'less'],
    load: async () => (await import('@codemirror/lang-css')).css()
  }),
  LanguageDescription.of({
    name: 'JSON',
    alias: ['json', 'jsonc'],
    load: async () => (await import('@codemirror/lang-json')).json()
  }),
  LanguageDescription.of({
    name: 'XML',
    alias: ['xml', 'svg'],
    load: async () => (await import('@codemirror/lang-xml')).xml()
  }),
  LanguageDescription.of({
    name: 'SQL',
    alias: ['sql'],
    load: async () => (await import('@codemirror/lang-sql')).sql()
  }),
  LanguageDescription.of({
    name: 'YAML',
    alias: ['yaml', 'yml'],
    load: async () => (await import('@codemirror/lang-yaml')).yaml()
  }),
  LanguageDescription.of({
    name: 'Shell',
    alias: ['sh', 'bash', 'zsh', 'shell'],
    load: async () => new LanguageSupport(StreamLanguage.define(shell))
  }),
  LanguageDescription.of({
    name: 'INI',
    alias: ['ini', 'conf', 'properties'],
    load: async () => new LanguageSupport(StreamLanguage.define(properties))
  })
]

export function languageExtension(languageId: string): Extension | null {
  switch (languageId) {
    case 'cpp':
      return cpp()
    case 'markdown':
      return [
        markdown({ codeLanguages: markdownCodeLanguages }),
        Prec.high(
          keymap.of([
            {
              key: 'Mod-b',
              run: (view) => {
                toggleBold(view)
                return true
              }
            },
            {
              key: 'Mod-i',
              run: (view) => {
                toggleItalic(view)
                return true
              }
            },
            {
              key: 'Mod-Shift-x',
              run: (view) => {
                toggleStrikethrough(view)
                return true
              }
            },
            {
              key: 'Mod-e',
              run: (view) => {
                toggleInlineCode(view)
                return true
              }
            },
            {
              key: 'Mod-k',
              run: (view) => {
                insertLink(view)
                return true
              }
            }
          ])
        )
      ]
    case 'javascript':
      return javascript()
    case 'typescript':
      return javascript({ typescript: true, jsx: true })
    case 'json':
      return json()
    case 'html':
      return [html(), closeBrackets(), keymap.of(closeBracketsKeymap)]
    case 'css':
      return css()
    case 'python':
      return python()
    case 'java':
      return java()
    case 'xml':
      return xml()
    case 'sql':
      return sql()
    case 'yaml':
      return yaml()
    case 'shell':
      return StreamLanguage.define(shell)
    case 'properties':
      return StreamLanguage.define(properties)
    default:
      return null
  }
}
