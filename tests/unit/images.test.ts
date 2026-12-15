import { describe, expect, it } from 'vitest'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { saveImageFile } from '../../src/main/images'

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=',
  'base64'
)

describe('saveImageFile', () => {
  it('writes PNG data into an assets directory next to the document', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'opennote-image-'))
    const sourcePath = join(directory, 'note.md')
    try {
      const saved = await saveImageFile(PNG, 'image/png', sourcePath)
      expect(saved.relativePath).toMatch(/^assets\/image-\d{8}-\d{6}-[a-z0-9]+\.png$/)
      expect(saved.absolutePath.startsWith(join(directory, 'assets'))).toBe(true)
      expect(await readFile(saved.absolutePath)).toEqual(PNG)
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })

  it('rejects unsupported or mismatched image data', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'opennote-image-'))
    const sourcePath = join(directory, 'note.md')
    try {
      await expect(saveImageFile(PNG, 'image/svg+xml', sourcePath)).rejects.toThrow(
        '不支持的图片格式'
      )
      await expect(saveImageFile(PNG, 'image/jpeg', sourcePath)).rejects.toThrow(
        '图片数据与格式不匹配'
      )
      await expect(saveImageFile(PNG, 'image/png', '')).rejects.toThrow(
        '请先保存当前 Markdown 文件'
      )
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })
})
