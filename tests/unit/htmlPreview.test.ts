import { describe, expect, it } from 'vitest'
import {
  buildHtmlPreviewDocument,
  directoryFileUrl,
  pathToFileUrl
} from '../../src/renderer/src/preview/htmlPreviewDocument'

describe('pathToFileUrl', () => {
  it('converts Windows paths and encodes spaces', () => {
    expect(pathToFileUrl('C:\\Users\\me\\a b.html')).toBe(
      'file:///C:/Users/me/a%20b.html'
    )
  })

  it('builds a directory URL with a trailing slash', () => {
    expect(directoryFileUrl('C:\\work\\index.html')).toBe('file:///C:/work/')
  })
})

describe('buildHtmlPreviewDocument', () => {
  const filePath = 'C:\\work\\index.html'

  it('injects charset, CSP and base into an existing head', () => {
    const source =
      '<!doctype html><html><head><title>Demo</title></head><body><h1>Hi</h1></body></html>'
    const result = buildHtmlPreviewDocument(source, filePath)

    expect(result).toContain('Content-Security-Policy')
    expect(result).toContain("script-src 'none'")
    expect(result).toContain('<base href="file:///C:/work/">')
    expect(result.indexOf('<meta charset="utf-8">')).toBeLessThan(
      result.indexOf('<title>Demo</title>')
    )
  })

  it('adds a head when html has no head', () => {
    const result = buildHtmlPreviewDocument('<html><body>fragment</body></html>', filePath)
    expect(result).toContain('<head><meta charset="utf-8">')
    expect(result).toContain('<base href="file:///C:/work/">')
  })

  it('inserts a head before a bare body', () => {
    const result = buildHtmlPreviewDocument('<body><p>text</p></body>', filePath)
    expect(result.indexOf('<head>')).toBeLessThan(result.indexOf('<body>'))
  })

  it('wraps bare fragments with a full document', () => {
    const result = buildHtmlPreviewDocument('<h1>Hello</h1>')
    expect(result.startsWith('<!doctype html><html><head>')).toBe(true)
    expect(result).toContain('<body><h1>Hello</h1></body>')
    expect(result).not.toContain('<base ')
  })

  it('escapes characters in the base attribute', () => {
    const result = buildHtmlPreviewDocument('<html><body></body></html>', 'C:\\A&B\\x.html')
    expect(result).toContain('file:///C:/A&amp;B/')
  })
})
