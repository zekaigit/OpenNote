import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { findFileArgument } from '../../src/main/fileArguments'

describe('findFileArgument', () => {
  let workDir = ''

  beforeEach(async () => {
    workDir = await mkdtemp(join(tmpdir(), 'opennote-args-'))
  })

  afterEach(async () => {
    await rm(workDir, { recursive: true, force: true })
  })

  it('finds a markdown file passed after the executable', async () => {
    const filePath = join(workDir, 'note.md')
    await writeFile(filePath, '# Note', 'utf8')

    expect(findFileArgument(['OpenNote.exe', filePath], workDir)).toBe(filePath)
  })

  it('resolves relative paths against the working directory', async () => {
    await mkdir(join(workDir, 'notes'))
    const filePath = join(workDir, 'notes', 'relative.md')
    await writeFile(filePath, '# Relative', 'utf8')

    expect(findFileArgument(['OpenNote.exe', join('notes', 'relative.md')], workDir)).toBe(
      filePath
    )
  })

  it('ignores flags, directories, and missing files', async () => {
    await mkdir(join(workDir, 'folder'))

    expect(
      findFileArgument(
        ['OpenNote.exe', '--enable-logging', join(workDir, 'folder'), 'missing.md'],
        workDir
      )
    ).toBeNull()
  })
})
