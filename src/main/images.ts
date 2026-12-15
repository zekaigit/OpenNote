import { promises as fs } from 'node:fs'
import { dirname, join } from 'node:path'
import type { SavedImage } from '@shared/types'

const MIME_EXTENSIONS: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/bmp': 'bmp'
}

const MAX_IMAGE_BYTES = 25 * 1024 * 1024

function matchesSignature(bytes: Uint8Array, mimeType: string): boolean {
  if (mimeType === 'image/png') {
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    )
  }
  if (mimeType === 'image/jpeg') {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  }
  if (mimeType === 'image/gif') {
    return (
      bytes.length >= 6 &&
      bytes[0] === 0x47 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x38
    )
  }
  if (mimeType === 'image/webp') {
    return (
      bytes.length >= 12 &&
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    )
  }
  if (mimeType === 'image/bmp') {
    return bytes.length >= 2 && bytes[0] === 0x42 && bytes[1] === 0x4d
  }
  return false
}

function timestamp(date: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0')
  return (
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}` +
    `-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
  )
}

export async function saveImageFile(
  data: Uint8Array | ArrayBuffer,
  mimeType: string,
  sourcePath: string
): Promise<SavedImage> {
  if (!sourcePath) throw new Error('请先保存当前 Markdown 文件')
  const extension = MIME_EXTENSIONS[mimeType]
  if (!extension) throw new Error('不支持的图片格式')

  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data)
  if (bytes.byteLength === 0) throw new Error('图片内容为空')
  if (bytes.byteLength > MAX_IMAGE_BYTES) throw new Error('图片不能超过 25 MB')
  if (!matchesSignature(bytes, mimeType)) throw new Error('图片数据与格式不匹配')

  const assetsDirectory = join(dirname(sourcePath), 'assets')
  await fs.mkdir(assetsDirectory, { recursive: true })

  const random = Math.random().toString(36).slice(2, 6)
  const fileName = `image-${timestamp(new Date())}-${random}.${extension}`
  const absolutePath = join(assetsDirectory, fileName)
  await fs.writeFile(absolutePath, Buffer.from(bytes))

  return {
    absolutePath,
    relativePath: `assets/${fileName}`
  }
}
