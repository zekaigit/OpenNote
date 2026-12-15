import { isUtf8 } from 'node:buffer'
import { promises as fs } from 'node:fs'
import iconv from 'iconv-lite'
import { detect as detectCharset } from 'jschardet'
import type {
  EolId,
  EncodingId,
  FileMeta,
  ReadFileOptions,
  ReadFileResult,
  SaveFileOptions,
  SaveFileResult
} from '@shared/types'
import { getEncodingInfo } from '@shared/encodings'

const DETECTION_SAMPLE_BYTES = 256 * 1024
const BINARY_SAMPLE_BYTES = 8 * 1024

interface BomInfo {
  encoding: EncodingId
  bytes: number
}

interface DetectedEncoding {
  encoding: EncodingId
  hasBOM: boolean
  confidence: number
}

interface EolInfo {
  eol: EolId
  mixed: boolean
  crlf: number
  lf: number
  cr: number
}

export function detectBOM(buffer: Uint8Array): BomInfo | null {
  if (buffer.length >= 4) {
    if (buffer[0] === 0xff && buffer[1] === 0xfe && buffer[2] === 0x00 && buffer[3] === 0x00) {
      return { encoding: 'utf-32le', bytes: 4 }
    }
    if (buffer[0] === 0x00 && buffer[1] === 0x00 && buffer[2] === 0xfe && buffer[3] === 0xff) {
      return { encoding: 'utf-32be', bytes: 4 }
    }
  }
  if (buffer.length >= 3 && buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf) {
    return { encoding: 'utf-8-bom', bytes: 3 }
  }
  if (buffer.length >= 2) {
    if (buffer[0] === 0xff && buffer[1] === 0xfe) return { encoding: 'utf-16le', bytes: 2 }
    if (buffer[0] === 0xfe && buffer[1] === 0xff) return { encoding: 'utf-16be', bytes: 2 }
  }
  return null
}

function mapDetectedEncoding(name: string | null | undefined): EncodingId {
  if (!name) return 'gb18030'
  const key = name.toUpperCase().replace(/[_ ]/g, '-')
  if (key === 'UTF-8' || key === 'ASCII' || key === 'US-ASCII') return 'utf-8'
  if (key === 'UTF-8-SIG') return 'utf-8-bom'
  if (key.startsWith('UTF-16')) return key.includes('BE') ? 'utf-16be' : 'utf-16le'
  if (key.startsWith('UTF-32')) return key.includes('BE') ? 'utf-32be' : 'utf-32le'
  if (key.startsWith('GB') || key === 'HZ-GB-2312' || key === 'WINDOWS-936' || key === 'CP936') {
    return 'gb18030'
  }
  if (key.startsWith('BIG5')) return 'big5'
  if (key === 'SHIFT-JIS' || key === 'SJIS' || key === 'CP932' || key === 'WINDOWS-932') {
    return 'shift_jis'
  }
  if (key === 'EUC-KR' || key === 'CP949' || key === 'WINDOWS-949') return 'euc-kr'
  if (key === 'ISO-8859-1' || key === 'LATIN1') return 'iso-8859-1'
  if (key === 'WINDOWS-1252' || key === 'CP1252') return 'windows-1252'
  if (key.startsWith('ISO-8859')) return 'windows-1252'
  return 'gb18030'
}

export function detectEncoding(buffer: Uint8Array): DetectedEncoding {
  const bom = detectBOM(buffer)
  if (bom) return { encoding: bom.encoding, hasBOM: true, confidence: 1 }
  if (buffer.length === 0) return { encoding: 'utf-8', hasBOM: false, confidence: 1 }
  if (isUtf8(buffer)) return { encoding: 'utf-8', hasBOM: false, confidence: 1 }

  let detectedName: string | null = null
  let confidence = 0.1
  try {
    const sample = buffer.subarray(0, Math.min(buffer.length, DETECTION_SAMPLE_BYTES))
    const result = detectCharset(sample)
    detectedName = result.encoding
    confidence = result.confidence || 0.1
  } catch {
    // Fall through to the conservative fallback below.
  }

  return {
    encoding: mapDetectedEncoding(detectedName),
    hasBOM: false,
    confidence
  }
}

export function decodeText(buffer: Uint8Array, encoding: EncodingId, stripBOM = true): string {
  const text = iconv.decode(Buffer.from(buffer), getEncodingInfo(encoding).iconv)
  if (stripBOM && text.charCodeAt(0) === 0xfeff) return text.slice(1)
  return text
}

export function encodeText(text: string, encoding: EncodingId, hasBOM: boolean): Buffer {
  const info = getEncodingInfo(encoding)
  const unicodeBOM = hasBOM || encoding === 'utf-8-bom'

  if (
    info.iconv === 'utf16le' ||
    info.iconv === 'utf16be' ||
    info.iconv === 'utf32le' ||
    info.iconv === 'utf32be'
  ) {
    return iconv.encode(text, info.iconv, { addBOM: unicodeBOM })
  }

  let encoded = iconv.encode(text, info.iconv)
  if (encoding === 'utf-8-bom' || (encoding === 'utf-8' && hasBOM)) {
    const alreadyHasBOM =
      encoded.length >= 3 && encoded[0] === 0xef && encoded[1] === 0xbb && encoded[2] === 0xbf
    if (!alreadyHasBOM) encoded = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), encoded])
  }
  return encoded
}

export function isLossyEncoding(text: string, encoding: EncodingId, hasBOM: boolean): boolean {
  if (getEncodingInfo(encoding).group === 'unicode') return false
  const encoded = encodeText(text, encoding, hasBOM)
  return decodeText(encoded, encoding, true) !== text
}

export function detectEol(text: string): EolInfo {
  let crlf = 0
  let lf = 0
  let cr = 0
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    if (code === 13) {
      if (text.charCodeAt(i + 1) === 10) {
        crlf++
        i++
      } else {
        cr++
      }
    } else if (code === 10) {
      lf++
    }
  }
  const eol: EolId = crlf >= lf && crlf >= cr ? 'CRLF' : lf >= cr ? 'LF' : 'CR'
  const kinds = (crlf > 0 ? 1 : 0) + (lf > 0 ? 1 : 0) + (cr > 0 ? 1 : 0)
  return { eol, mixed: kinds > 1, crlf, lf, cr }
}

export function normalizeEol(text: string): string {
  return text.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
}

export function applyEol(text: string, eol: EolId): string {
  const separator = eol === 'CRLF' ? '\r\n' : eol === 'CR' ? '\r' : '\n'
  return normalizeEol(text).replace(/\n/g, separator)
}

export function looksBinary(buffer: Uint8Array): boolean {
  const length = Math.min(buffer.length, BINARY_SAMPLE_BYTES)
  if (length === 0) return false
  let nul = 0
  let control = 0
  for (let i = 0; i < length; i++) {
    const byte = buffer[i]
    if (byte === 0) {
      nul++
    } else if (byte < 7 || (byte > 13 && byte < 32)) {
      control++
    }
  }
  return nul > 0 || control / length > 0.3
}

export function isBinaryBuffer(buffer: Uint8Array): boolean {
  const bom = detectBOM(buffer)
  if (bom && bom.encoding !== 'utf-8-bom') return false
  return looksBinary(buffer)
}

export async function readTextFile(filePath: string, options: ReadFileOptions = {}): Promise<ReadFileResult> {
  const stat = await fs.stat(filePath)
  if (!stat.isFile()) throw new Error('所选路径不是一个文件')

  let readSize = stat.size
  let truncated: number | undefined
  if (options.previewBytes !== undefined && options.previewBytes > 0 && options.previewBytes < stat.size) {
    readSize = options.previewBytes
    truncated = readSize
  }

  let buffer = Buffer.alloc(readSize)
  if (readSize > 0) {
    const handle = await fs.open(filePath, 'r')
    try {
      const { bytesRead } = await handle.read(buffer, 0, readSize, 0)
      buffer = buffer.subarray(0, bytesRead)
    } finally {
      await handle.close()
    }
  }

  const bom = detectBOM(buffer)
  let encoding: EncodingId
  let hasBOM = false
  let confidence = 1

  if (options.encoding) {
    encoding = options.encoding
    if (bom) {
      hasBOM =
        bom.encoding === encoding || (encoding === 'utf-8' && bom.encoding === 'utf-8-bom')
    }
    if (encoding === 'utf-8-bom') hasBOM = true
  } else if (bom) {
    encoding = bom.encoding
    hasBOM = true
  } else {
    const detected = detectEncoding(buffer)
    encoding = detected.encoding
    confidence = detected.confidence
  }

  const decoded = decodeText(buffer, encoding, true)
  const eolInfo = detectEol(decoded)
  const text = normalizeEol(decoded)
  const unicodeEncoding = encoding.startsWith('utf-16') || encoding.startsWith('utf-32')
  const isBinary =
    bom && bom.encoding !== 'utf-8-bom'
      ? false
      : !options.forceText && !unicodeEncoding && looksBinary(buffer)

  const meta: FileMeta = {
    encoding,
    hasBOM,
    confidence,
    eol: eolInfo.eol,
    mixedEol: eolInfo.mixed,
    size: stat.size,
    mtimeMs: stat.mtimeMs,
    isBinary,
    truncated
  }

  return { path: filePath, text, meta }
}

async function delay(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms))
}

export async function writeTextFile(
  filePath: string,
  text: string,
  options: SaveFileOptions
): Promise<SaveFileResult> {
  const content = applyEol(text, options.eol)
  const lossy = isLossyEncoding(content, options.encoding, options.hasBOM)
  const buffer = encodeText(content, options.encoding, options.hasBOM)
  const tempPath = `${filePath}.${process.pid}.${Date.now()}.opennote-tmp`

  let saved = false
  let lastError: unknown
  for (let attempt = 0; attempt < 3 && !saved; attempt++) {
    try {
      await fs.writeFile(tempPath, buffer)
      await fs.rename(tempPath, filePath)
      saved = true
    } catch (error) {
      lastError = error
      await delay(80)
    }
  }

  if (!saved) {
    try {
      await fs.writeFile(filePath, buffer)
      await fs.unlink(tempPath).catch(() => undefined)
      saved = true
    } catch (error) {
      lastError = error
    }
  }

  if (!saved) {
    await fs.unlink(tempPath).catch(() => undefined)
    throw lastError instanceof Error ? lastError : new Error('保存文件失败')
  }

  const stat = await fs.stat(filePath)
  return { mtimeMs: stat.mtimeMs, size: stat.size, lossy }
}

export function checkEncodingLoss(
  text: string,
  options: SaveFileOptions
): boolean {
  return isLossyEncoding(applyEol(text, options.eol), options.encoding, options.hasBOM)
}
