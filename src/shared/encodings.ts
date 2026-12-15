import type { EncodingId } from './types'

export interface EncodingInfo {
  id: EncodingId
  label: string
  shortLabel: string
  /** Encoding name understood by iconv-lite. */
  iconv: string
  group: 'unicode' | 'chinese' | 'japanese' | 'korean' | 'western'
  /** Unicode encodings get a BOM by default when converting. */
  unicodeBOM: boolean
}

export const ENCODINGS: EncodingInfo[] = [
  {
    id: 'utf-8',
    label: 'UTF-8',
    shortLabel: 'UTF-8',
    iconv: 'utf8',
    group: 'unicode',
    unicodeBOM: false
  },
  {
    id: 'utf-8-bom',
    label: 'UTF-8 BOM',
    shortLabel: 'UTF-8 BOM',
    iconv: 'utf8',
    group: 'unicode',
    unicodeBOM: true
  },
  {
    id: 'utf-16le',
    label: 'UTF-16 LE',
    shortLabel: 'UTF-16 LE',
    iconv: 'utf16le',
    group: 'unicode',
    unicodeBOM: true
  },
  {
    id: 'utf-16be',
    label: 'UTF-16 BE',
    shortLabel: 'UTF-16 BE',
    iconv: 'utf16be',
    group: 'unicode',
    unicodeBOM: true
  },
  {
    id: 'utf-32le',
    label: 'UTF-32 LE',
    shortLabel: 'UTF-32 LE',
    iconv: 'utf32le',
    group: 'unicode',
    unicodeBOM: true
  },
  {
    id: 'utf-32be',
    label: 'UTF-32 BE',
    shortLabel: 'UTF-32 BE',
    iconv: 'utf32be',
    group: 'unicode',
    unicodeBOM: true
  },
  {
    id: 'gb18030',
    label: 'GBK / GB18030 (ANSI)',
    shortLabel: 'GBK',
    iconv: 'gb18030',
    group: 'chinese',
    unicodeBOM: false
  },
  {
    id: 'big5',
    label: 'Big5 (繁体中文)',
    shortLabel: 'Big5',
    iconv: 'big5',
    group: 'chinese',
    unicodeBOM: false
  },
  {
    id: 'shift_jis',
    label: 'Shift-JIS (日文)',
    shortLabel: 'Shift-JIS',
    iconv: 'shiftjis',
    group: 'japanese',
    unicodeBOM: false
  },
  {
    id: 'euc-kr',
    label: 'EUC-KR (韩文)',
    shortLabel: 'EUC-KR',
    iconv: 'euckr',
    group: 'korean',
    unicodeBOM: false
  },
  {
    id: 'windows-1252',
    label: 'Windows-1252 (西欧)',
    shortLabel: 'Windows-1252',
    iconv: 'windows1252',
    group: 'western',
    unicodeBOM: false
  },
  {
    id: 'iso-8859-1',
    label: 'ISO-8859-1 (Latin-1)',
    shortLabel: 'Latin-1',
    iconv: 'latin1',
    group: 'western',
    unicodeBOM: false
  }
]

const ENCODING_MAP = new Map<EncodingId, EncodingInfo>(ENCODINGS.map((e) => [e.id, e]))

export function getEncodingInfo(id: EncodingId): EncodingInfo {
  return ENCODING_MAP.get(id) ?? ENCODINGS[0]
}

export function encodingLabel(id: EncodingId): string {
  return getEncodingInfo(id).shortLabel
}

export function encodingIconvName(id: EncodingId): string {
  return getEncodingInfo(id).iconv
}

export function isUnicodeEncoding(id: EncodingId): boolean {
  return getEncodingInfo(id).group === 'unicode'
}

export function defaultBOMForEncoding(id: EncodingId): boolean {
  return getEncodingInfo(id).unicodeBOM
}

/** Encodings shown in the "convert"/"reopen" menu. */
export const MENU_ENCODINGS: EncodingId[] = [
  'utf-8',
  'utf-8-bom',
  'utf-16le',
  'utf-16be',
  'utf-32le',
  'utf-32be',
  'gb18030',
  'big5',
  'shift_jis',
  'euc-kr',
  'windows-1252',
  'iso-8859-1'
]
