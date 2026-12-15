import { describe, expect, it } from 'vitest'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import iconv from 'iconv-lite'
import {
  applyEol,
  checkEncodingLoss,
  decodeText,
  detectEncoding,
  detectEol,
  encodeText,
  isBinaryBuffer,
  isLossyEncoding,
  normalizeEol,
  readTextFile,
  writeTextFile
} from '../../src/main/encoding'

const SIMPLIFIED = '中文测试文本，用于检测简体中文编码。OpenNote 支持 GBK 与 UTF-8。'
const TRADITIONAL = '繁體中文測試：這是一個檔案編輯器，支援編碼轉換與搜尋功能。'

function utf8Bom(text: string): Buffer {
  return Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(text, 'utf8')])
}

describe('detectEncoding', () => {
  it('detects plain UTF-8', () => {
    const result = detectEncoding(Buffer.from(SIMPLIFIED, 'utf8'))
    expect(result.encoding).toBe('utf-8')
    expect(result.hasBOM).toBe(false)
  })

  it('detects UTF-8 with BOM', () => {
    const result = detectEncoding(utf8Bom(SIMPLIFIED))
    expect(result.encoding).toBe('utf-8-bom')
    expect(result.hasBOM).toBe(true)
  })

  it('detects GB18030/GBK', () => {
    const buffer = iconv.encode(SIMPLIFIED.repeat(3), 'gb18030')
    const result = detectEncoding(buffer)
    expect(result.encoding).toBe('gb18030')
  })

  it('detects Big5', () => {
    const buffer = iconv.encode(TRADITIONAL.repeat(3), 'big5')
    const result = detectEncoding(buffer)
    expect(result.encoding).toBe('big5')
  })

  it('detects UTF-16LE and UTF-16BE BOMs', () => {
    const le = Buffer.concat([
      Buffer.from([0xff, 0xfe]),
      iconv.encode(SIMPLIFIED, 'utf16le')
    ])
    const be = Buffer.concat([
      Buffer.from([0xfe, 0xff]),
      iconv.encode(SIMPLIFIED, 'utf16be')
    ])
    expect(detectEncoding(le).encoding).toBe('utf-16le')
    expect(detectEncoding(be).encoding).toBe('utf-16be')
  })

  it('treats empty files as UTF-8', () => {
    const result = detectEncoding(Buffer.alloc(0))
    expect(result.encoding).toBe('utf-8')
  })
})

describe('encode/decode round trips', () => {
  it('round-trips UTF-8', () => {
    const buffer = encodeText(SIMPLIFIED, 'utf-8', false)
    expect(decodeText(buffer, 'utf-8')).toBe(SIMPLIFIED)
    expect(buffer.subarray(0, 3).toString('hex')).not.toBe('efbbbf')
  })

  it('adds and strips UTF-8 BOM', () => {
    const buffer = encodeText(SIMPLIFIED, 'utf-8-bom', false)
    expect(buffer.subarray(0, 3).toString('hex')).toBe('efbbbf')
    expect(decodeText(buffer, 'utf-8-bom')).toBe(SIMPLIFIED)
  })

  it('round-trips UTF-16 and UTF-32 with BOM', () => {
    for (const encoding of ['utf-16le', 'utf-16be', 'utf-32le', 'utf-32be'] as const) {
      const buffer = encodeText(SIMPLIFIED, encoding, true)
      expect(decodeText(buffer, encoding)).toBe(SIMPLIFIED)
    }
  })

  it('round-trips GB18030 and Big5', () => {
    const gb = encodeText(SIMPLIFIED, 'gb18030', false)
    expect(decodeText(gb, 'gb18030')).toBe(SIMPLIFIED)

    const big5 = encodeText(TRADITIONAL, 'big5', false)
    expect(decodeText(big5, 'big5')).toBe(TRADITIONAL)
  })

  it('detects lossy conversions', () => {
    expect(isLossyEncoding('中文', 'windows-1252', false)).toBe(true)
    expect(isLossyEncoding('café', 'windows-1252', false)).toBe(false)
    expect(checkEncodingLoss('中文', { encoding: 'gb18030', hasBOM: false, eol: 'LF' })).toBe(
      false
    )
  })
})

describe('EOL handling', () => {
  it('detects the dominant EOL and mixed files', () => {
    expect(detectEol('a\r\nb\r\nc').eol).toBe('CRLF')
    expect(detectEol('a\nb\nc').eol).toBe('LF')
    expect(detectEol('a\rb\r').eol).toBe('CR')
    expect(detectEol('a\r\nb\nc').mixed).toBe(true)
  })

  it('normalizes and re-applies EOLs', () => {
    const text = 'a\r\nb\rc\nd'
    expect(normalizeEol(text)).toBe('a\nb\nc\nd')
    expect(applyEol(text, 'CRLF')).toBe('a\r\nb\r\nc\r\nd')
    expect(applyEol(text, 'LF')).toBe('a\nb\nc\nd')
    expect(applyEol(text, 'CR')).toBe('a\rb\rc\rd')
  })
})

describe('binary detection', () => {
  it('detects NUL bytes but not UTF-16 text', () => {
    expect(isBinaryBuffer(Buffer.from([0x41, 0x00, 0x42]))).toBe(true)
    const utf16 = Buffer.concat([Buffer.from([0xff, 0xfe]), iconv.encode('abc', 'utf16le')])
    expect(isBinaryBuffer(utf16)).toBe(false)
  })
})

describe('file read/write', () => {
  it('round-trips GBK with CRLF through disk', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'opennote-test-'))
    const filePath = join(dir, 'sample.txt')
    try {
      const text = '第一行\n第二行 中文'
      const saved = await writeTextFile(filePath, text, {
        encoding: 'gb18030',
        hasBOM: false,
        eol: 'CRLF'
      })
      expect(saved.lossy).toBe(false)

      const raw = await readFile(filePath)
      expect(iconv.decode(raw, 'gb18030')).toBe('第一行\r\n第二行 中文')

      const result = await readTextFile(filePath)
      expect(result.text).toBe('第一行\n第二行 中文')
      expect(result.meta.encoding).toBe('gb18030')
      expect(result.meta.eol).toBe('CRLF')
      expect(result.meta.isBinary).toBe(false)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('writes UTF-8 BOM', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'opennote-test-'))
    const filePath = join(dir, 'bom.txt')
    try {
      await writeTextFile(filePath, 'hello 世界', {
        encoding: 'utf-8-bom',
        hasBOM: true,
        eol: 'LF'
      })
      const raw = await readFile(filePath)
      expect(raw.subarray(0, 3).toString('hex')).toBe('efbbbf')
      const result = await readTextFile(filePath)
      expect(result.meta.encoding).toBe('utf-8-bom')
      expect(result.meta.hasBOM).toBe(true)
      expect(result.text).toBe('hello 世界')
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('opens BOM-less UTF-16 without flagging it as binary', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'opennote-test-'))
    const filePath = join(dir, 'utf16.txt')
    try {
      const text = 'BOM-less UTF-16 test 中文内容'
      await writeFile(filePath, iconv.encode(text, 'utf16le'))
      const result = await readTextFile(filePath)
      expect(result.meta.encoding).toBe('utf-16le')
      expect(result.meta.isBinary).toBe(false)
      expect(result.text).toBe(text)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('truncates previews', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'opennote-test-'))
    const filePath = join(dir, 'big.txt')
    try {
      await writeTextFile(filePath, '0123456789abcdef', {
        encoding: 'utf-8',
        hasBOM: false,
        eol: 'LF'
      })
      const result = await readTextFile(filePath, { previewBytes: 6 })
      expect(result.text).toBe('012345')
      expect(result.meta.truncated).toBe(6)
      expect(result.meta.size).toBe(16)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})
