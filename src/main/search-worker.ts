import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { parentPort, workerData } from 'node:worker_threads'
import type { SearchInFilesOptions, SearchMatch } from '@shared/types'
import { decodeText, detectEncoding, isBinaryBuffer, normalizeEol } from './encoding'

interface WorkerInput {
  jobId: string
  options: SearchInFilesOptions
}

const { jobId, options } = workerData as WorkerInput

let cancelled = false
let stop = false
let filesScanned = 0
let totalMatches = 0
let pending: SearchMatch[] = []

const maxResults = clampNumber(options.maxResults, 1, 50000, 10000)
const maxFileBytes = clampNumber(options.maxFileSizeMB, 1, 200, 20) * 1024 * 1024

parentPort?.on('message', (message: { type?: string }) => {
  if (message?.type === 'cancel') cancelled = true
})

function clampNumber(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, value))
}

function post(message: unknown): void {
  parentPort?.postMessage(message)
}

function flush(): void {
  if (pending.length === 0) return
  post({
    type: 'batch',
    jobId,
    matches: pending,
    filesScanned,
    totalMatches,
    truncated: totalMatches >= maxResults
  })
  pending = []
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function buildMatcher(): RegExp | null {
  if (!options.query) return null
  let source = options.regex ? options.query : escapeRegExp(options.query)
  let flags = options.caseSensitive ? 'g' : 'gi'
  if (options.wholeWord) {
    if (options.regex) {
      source = `\\b(?:${source})\\b`
    } else {
      source = `(?<![\\p{L}\\p{N}_])(?:${source})(?![\\p{L}\\p{N}_])`
      flags += 'u'
    }
  }
  try {
    return new RegExp(source, flags)
  } catch {
    return null
  }
}

function globToSource(glob: string): string {
  let source = ''
  for (const char of glob) {
    if (char === '*') source += '.*'
    else if (char === '?') source += '.'
    else source += char.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  }
  return source
}

function compileMask(mask: string): (name: string) => boolean {
  const patterns = mask
    .split(/[;,]/)
    .map((part) => part.trim())
    .filter(Boolean)
  if (patterns.length === 0 || patterns.some((pattern) => pattern === '*' || pattern === '*.*')) {
    return () => true
  }
  const regexps = patterns.map((pattern) => new RegExp(`^${globToSource(pattern)}$`, 'i'))
  return (name) => regexps.some((regexp) => regexp.test(name))
}

function locate(
  text: string,
  index: number,
  state: { line: number; lineStart: number; lineEnd: number; scanPos: number }
): { line: number; column: number; lineStart: number; lineEnd: number } {
  while (true) {
    if (state.lineEnd === -1) {
      const newline = text.indexOf('\n', state.scanPos)
      state.lineEnd = newline === -1 ? text.length : newline
    }
    if (index < state.lineEnd || state.lineEnd === text.length) break
    state.line++
    state.lineStart = state.lineEnd + 1
    state.scanPos = state.lineStart
    const newline = text.indexOf('\n', state.scanPos)
    state.lineEnd = newline === -1 ? text.length : newline
  }
  return {
    line: state.line,
    column: index - state.lineStart + 1,
    lineStart: state.lineStart,
    lineEnd: state.lineEnd
  }
}

async function scanFile(filePath: string, matcher: RegExp): Promise<void> {
  if (stop || cancelled) return

  let stat
  try {
    stat = await fs.stat(filePath)
  } catch {
    return
  }
  if (!stat.isFile() || stat.size === 0 || stat.size > maxFileBytes) return

  filesScanned++
  let buffer: Buffer
  try {
    buffer = await fs.readFile(filePath)
  } catch {
    return
  }

  if (isBinaryBuffer(buffer)) return

  const detection = detectEncoding(buffer)
  const text = normalizeEol(decodeText(buffer, detection.encoding, true))

  matcher.lastIndex = 0
  const state = { line: 1, lineStart: 0, lineEnd: -1, scanPos: 0 }
  let match: RegExpExecArray | null
  while ((match = matcher.exec(text)) !== null) {
    if (stop || cancelled) return
    if (match[0].length === 0) {
      matcher.lastIndex++
      continue
    }

    const located = locate(text, match.index, state)
    const snippetStart = Math.max(located.lineStart, match.index - 80)
    const snippetEnd = Math.min(located.lineEnd, match.index + match[0].length + 160)
    const prefix = snippetStart > located.lineStart ? '…' : ''
    const suffix = snippetEnd < located.lineEnd ? '…' : ''
    const lineText = prefix + text.slice(snippetStart, snippetEnd) + suffix

    pending.push({
      file: filePath,
      line: located.line,
      column: located.column,
      lineText,
      matchStart: (prefix ? 1 : 0) + (match.index - snippetStart),
      matchLength: Math.min(match[0].length, 1000)
    })
    totalMatches++

    if (totalMatches >= maxResults) {
      stop = true
      break
    }
    if (pending.length >= 100) flush()
  }
}

async function scanDirectory(directory: string, depth: number, maskTest: (name: string) => boolean, matcher: RegExp): Promise<void> {
  if (stop || cancelled || depth > 24) return

  let entries
  try {
    entries = await fs.readdir(directory, { withFileTypes: true })
  } catch {
    return
  }

  for (const entry of entries) {
    if (stop || cancelled) return
    const fullPath = join(directory, entry.name)
    if (entry.isDirectory()) {
      if (!options.subdirectories) continue
      if (options.excludeDirs.includes(entry.name)) continue
      await scanDirectory(fullPath, depth + 1, maskTest, matcher)
    } else if (entry.isFile() && maskTest(entry.name)) {
      await scanFile(fullPath, matcher)
    }
  }
}

async function run(): Promise<void> {
  const matcher = buildMatcher()
  if (!matcher) {
    post({
      type: 'done',
      jobId,
      filesScanned,
      totalMatches,
      truncated: false,
      cancelled,
      error: options.regex ? '正则表达式无效' : '查找内容不能为空'
    })
    return
  }

  const maskTest = compileMask(options.mask)
  await scanDirectory(options.directory, 0, maskTest, matcher)
  flush()
  post({
    type: 'done',
    jobId,
    filesScanned,
    totalMatches,
    truncated: stop && !cancelled,
    cancelled
  })
}

run().catch((error: unknown) => {
  flush()
  post({
    type: 'done',
    jobId,
    filesScanned,
    totalMatches,
    truncated: false,
    cancelled,
    error: error instanceof Error ? error.message : String(error)
  })
})
