const PREVIEW_CSP = [
  "default-src 'none'",
  "script-src 'none'",
  "object-src 'none'",
  "frame-src 'none'",
  "form-action 'none'",
  "base-uri file:",
  'img-src file: data:',
  "style-src 'unsafe-inline' file:",
  'font-src file: data:',
  'media-src file: data:'
].join('; ')

export function pathToFileUrl(filePath: string): string {
  let normalized = filePath.replace(/\\/g, '/')
  if (!normalized.startsWith('/')) normalized = '/' + normalized
  const encoded = encodeURI(normalized).replace(/#/g, '%23').replace(/\?/g, '%3F')
  return 'file://' + encoded
}

export function directoryFileUrl(filePath: string): string {
  const normalized = filePath.replace(/\\/g, '/')
  const index = normalized.lastIndexOf('/')
  if (index < 0) return ''
  return pathToFileUrl(normalized.slice(0, index + 1))
}

function escapeAttribute(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

/**
 * Build the srcdoc document used by the sandboxed HTML preview.
 *
 * Scripts are blocked by both the iframe sandbox (no allow-scripts) and the
 * injected CSP. Local relative assets are resolved against the source file's
 * directory; remote resources are intentionally blocked.
 */
export function buildHtmlPreviewDocument(source: string, filePath?: string | null): string {
  const base = filePath ? directoryFileUrl(filePath) : ''
  const head = [
    '<meta charset="utf-8">',
    `<meta http-equiv="Content-Security-Policy" content="${PREVIEW_CSP}">`,
    base ? `<base href="${escapeAttribute(base)}">` : ''
  ]
    .filter(Boolean)
    .join('')

  if (/<head[\s>]/i.test(source)) {
    return source.replace(/<head[^>]*>/i, (match) => match + head)
  }

  if (/<html[\s>]/i.test(source)) {
    return source.replace(/<html[^>]*>/i, (match) => `${match}<head>${head}</head>`)
  }

  if (/<body[\s>]/i.test(source)) {
    return source.replace(/<body[^>]*>/i, (match) => `<head>${head}</head>${match}`)
  }

  return `<!doctype html><html><head>${head}</head><body>${source}</body></html>`
}
