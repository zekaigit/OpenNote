import { test, expect, _electron as electron } from '@playwright/test'
import type { ElectronApplication, Page } from '@playwright/test'
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import iconv from 'iconv-lite'

interface Harness {
  app: ElectronApplication
  page: Page
  userDataDir: string
  workDir: string
}

async function launch(
  existingUserDataDir?: string,
  existingWorkDir?: string,
  hideWindow = true
): Promise<Harness> {
  const userDataDir = existingUserDataDir ?? (await mkdtemp(join(tmpdir(), 'opennote-user-')))
  const workDir = existingWorkDir ?? (await mkdtemp(join(tmpdir(), 'opennote-work-')))
  const app = await electron.launch({
    args: ['.'],
    env: {
      ...process.env,
      OPENNOTE_USER_DATA: userDataDir,
      ...(hideWindow ? { OPENNOTE_HIDE_WINDOW: '1' } : {})
    }
  })
  const page = await app.firstWindow()
  await page.waitForSelector('.app', { timeout: 30000 })
  return { app, page, userDataDir, workDir }
}

async function stop(harness: Harness): Promise<void> {
  try {
    await harness.app.evaluate(({ app }) => {
      app.exit(0)
    })
  } catch {
    // The app may already be gone.
  }
  try {
    await harness.app.close()
  } catch {
    // Ignore cleanup races.
  }
}

async function dispose(harness: Harness): Promise<void> {
  await stop(harness)
  await rm(harness.userDataDir, { recursive: true, force: true }).catch(() => undefined)
  await rm(harness.workDir, { recursive: true, force: true }).catch(() => undefined)
}

async function menu(harness: Harness, payload: { id: string; arg?: string }): Promise<void> {
  await harness.app.evaluate(({ BrowserWindow }, action) => {
    BrowserWindow.getAllWindows()[0]?.webContents.send('menu:action', action)
  }, payload)
}

async function openFile(harness: Harness, filePath: string): Promise<void> {
  await menu(harness, { id: 'file:openPath', arg: filePath })
}

test('launches with an untitled tab and a secure preload bridge', async () => {
  const harness = await launch()
  const errors: string[] = []
  harness.page.on('pageerror', (error) => errors.push(error.message))

  try {
    await expect(harness.page.locator('.tab-name').first()).toContainText('未命名')
    await expect(harness.page.locator('.cm-content')).toBeVisible()

    const apiKeys = await harness.page.evaluate(() =>
      Object.keys((window as unknown as { api: Record<string, unknown> }).api).sort()
    )
    expect(apiKeys).toContain('readFile')
    expect(apiKeys).toContain('searchInFiles')

    const nodeRequire = await harness.page.evaluate(
      () => typeof (window as unknown as { require?: unknown }).require
    )
    expect(nodeRequire).toBe('undefined')
    expect(errors).toEqual([])
  } finally {
    await dispose(harness)
  }
})

test('opens maximized on first launch', async () => {
  const harness = await launch(undefined, undefined, false)

  try {
    await expect
      .poll(
        () =>
          harness.app.evaluate(({ BrowserWindow }) => {
            return BrowserWindow.getAllWindows()[0]?.isMaximized() ?? false
          }),
        { timeout: 10000 }
      )
      .toBe(true)
  } finally {
    await dispose(harness)
  }
})

test('opens UTF-8 markdown, edits and saves', async () => {
  const harness = await launch()
  const filePath = join(harness.workDir, 'sample.md')

  try {
    await writeFile(filePath, '# 测试标题\n\nHello **世界**\n', 'utf8')
    await openFile(harness, filePath)

    await expect(harness.page.locator('.tab.active .tab-name')).toHaveText('sample.md')
    await expect(harness.page.locator('.status-bar')).toContainText('UTF-8')
    await expect(harness.page.locator('.cm-content')).toContainText('Hello')

    await harness.page.locator('.cm-content').click()
    await harness.page.keyboard.press('Control+End')
    await harness.page.keyboard.type('\n新增行')
    await expect(harness.page.locator('.tab.active .tab-dirty')).toHaveClass(/visible/)

    await menu(harness, { id: 'file:save' })
    await expect(harness.page.locator('.tab.active .tab-dirty')).not.toHaveClass(/visible/)
    await expect.poll(async () => readFile(filePath, 'utf8')).toContain('新增行')
  } finally {
    await dispose(harness)
  }
})

test('opens a markdown file forwarded to the running instance', async () => {
  const harness = await launch()
  const filePath = join(harness.workDir, 'forwarded.md')

  try {
    await writeFile(filePath, '# Forwarded file\n', 'utf8')
    await harness.app.evaluate(
      ({ app }, payload) => {
        app.emit('second-instance', {} as Electron.Event, payload.commandLine, payload.cwd)
      },
      { commandLine: [process.execPath, filePath], cwd: harness.workDir }
    )

    await expect(harness.page.locator('.tab.active .tab-name')).toHaveText('forwarded.md')
    await expect(harness.page.locator('.cm-content')).toContainText('Forwarded file')
  } finally {
    await dispose(harness)
  }
})

test('opens a GBK file and converts it to UTF-8 on save', async () => {
  const harness = await launch()
  const filePath = join(harness.workDir, 'gbk.txt')

  try {
    await writeFile(filePath, iconv.encode('第一行 中文\n第二行\n', 'gb18030'))
    await openFile(harness, filePath)

    await expect(harness.page.locator('.status-bar')).toContainText('GBK')
    await expect(harness.page.locator('.cm-content')).toContainText('第一行')

    await menu(harness, { id: 'encoding:convert', arg: 'utf-8' })
    await expect(harness.page.locator('.status-bar')).toContainText('UTF-8')
    await expect(harness.page.locator('.tab.active .tab-dirty')).toHaveClass(/visible/)

    await menu(harness, { id: 'file:save' })
    await expect
      .poll(async () => (await readFile(filePath)).toString('utf8'))
      .toBe('第一行 中文\n第二行\n')
  } finally {
    await dispose(harness)
  }
})

test('finds and replaces all matches in the current document', async () => {
  const harness = await launch()
  const filePath = join(harness.workDir, 'find.txt')

  try {
    await writeFile(filePath, 'alpha beta alpha gamma ALPHA\n', 'utf8')
    await openFile(harness, filePath)
    await expect(harness.page.locator('.tab.active .tab-name')).toHaveText('find.txt')

    await menu(harness, { id: 'search:find' })
    const dialog = harness.page.locator('.find-dialog')
    await expect(dialog).toBeVisible()

    const queryInput = dialog.locator('.field input[type="text"]').first()
    await queryInput.fill('alpha')
    await dialog.getByRole('button', { name: '查找全部' }).click()
    await expect(dialog.locator('.find-message')).toContainText('找到 3 处')

    await dialog.locator('.find-tabs button', { hasText: '替换' }).click()
    const replaceInput = dialog.locator('.field input[type="text"]').nth(1)
    await replaceInput.fill('delta')
    await dialog.getByRole('button', { name: '全部替换' }).click()
    await expect(dialog.locator('.find-message')).toContainText('已替换 3 处')
    await expect(harness.page.locator('.cm-content')).toContainText(
      'delta beta delta gamma delta'
    )

    await menu(harness, { id: 'file:save' })
    await expect.poll(async () => readFile(filePath, 'utf8')).toContain('gamma')
  } finally {
    await dispose(harness)
  }
})

test('finds across files and opens a result', async () => {
  const harness = await launch()
  const searchDir = join(harness.workDir, 'searchdir')

  try {
    await mkdir(searchDir, { recursive: true })
    await writeFile(join(searchDir, 'a.txt'), 'needle one\nneedle two\n', 'utf8')
    await writeFile(join(searchDir, 'b.md'), '# needle\n', 'utf8')

    await menu(harness, { id: 'search:findInFiles' })
    const dialog = harness.page.locator('.find-dialog')
    await dialog.locator('.find-tabs button', { hasText: '在文件中查找' }).click()

    const fields = dialog.locator('.field input[type="text"]')
    await fields.nth(0).fill('needle')
    await fields.nth(1).fill(searchDir)
    await dialog.locator('.find-actions .primary-button').click()

    await expect(harness.page.locator('.results-panel')).toBeVisible()
    await expect(harness.page.locator('.result-row').first()).toBeVisible({ timeout: 20000 })
    await expect(harness.page.locator('.result-row')).toHaveCount(3)

    await harness.page.locator('.result-row').first().click()
    await expect(harness.page.locator('.status-bar')).toContainText('searchdir')
  } finally {
    await dispose(harness)
  }
})

test('keeps each tab state and undo history when switching tabs', async () => {
  const harness = await launch()
  const fileA = join(harness.workDir, 'a.txt')
  const fileB = join(harness.workDir, 'b.txt')

  try {
    await writeFile(fileA, 'AAA\n', 'utf8')
    await writeFile(fileB, 'BBB\n', 'utf8')

    await openFile(harness, fileA)
    await expect(harness.page.locator('.tab.active .tab-name')).toHaveText('a.txt')
    await openFile(harness, fileB)
    await expect(harness.page.locator('.tab.active .tab-name')).toHaveText('b.txt')

    await harness.page.locator('.cm-content').click()
    await harness.page.keyboard.press('Control+End')
    await harness.page.keyboard.type('X')
    await expect(harness.page.locator('.tab.active .tab-dirty')).toHaveClass(/visible/)

    await harness.page.locator('.tab', { hasText: 'a.txt' }).click()
    await expect(harness.page.locator('.tab.active .tab-name')).toHaveText('a.txt')
    await expect(harness.page.locator('.cm-content')).toContainText('AAA')

    await harness.page.locator('.tab', { hasText: 'b.txt' }).click()
    await expect(harness.page.locator('.cm-content')).toContainText('BBBX')

    await harness.page.keyboard.press('Control+z')
    await expect(harness.page.locator('.cm-content')).not.toContainText('BBBX')
  } finally {
    await dispose(harness)
  }
})

test('restores open files on the next launch', async () => {
  const userDataDir = await mkdtemp(join(tmpdir(), 'opennote-session-user-'))
  const workDir = await mkdtemp(join(tmpdir(), 'opennote-session-work-'))
  const filePath = join(workDir, 'session.txt')
  await writeFile(filePath, 'session content\n', 'utf8')

  const first = await launch(userDataDir, workDir)
  try {
    await openFile(first, filePath)
    await expect(first.page.locator('.tab.active .tab-name')).toHaveText('session.txt')
    await first.page.waitForTimeout(1000)
    await first.app.evaluate(({ BrowserWindow }) => {
      BrowserWindow.getAllWindows()[0]?.close()
    })
    await first.app.close()
  } catch {
    await stop(first)
  }

  const second = await launch(userDataDir, workDir)
  try {
    await expect(
      second.page.locator('.tab-name').filter({ hasText: 'session.txt' })
    ).toBeVisible({ timeout: 20000 })
  } finally {
    await dispose(second)
    await rm(userDataDir, { recursive: true, force: true }).catch(() => undefined)
    await rm(workDir, { recursive: true, force: true }).catch(() => undefined)
  }
})

test('opens oversized session files in read-only large-file mode', async () => {
  const userDataDir = await mkdtemp(join(tmpdir(), 'opennote-large-user-'))
  const workDir = await mkdtemp(join(tmpdir(), 'opennote-large-work-'))
  const filePath = join(workDir, 'large.txt')

  try {
    const content = '0123456789ABCDEF\n'.repeat(512)
    await writeFile(filePath, content, 'utf8')
    await writeFile(
      join(userDataDir, 'settings.json'),
      JSON.stringify({
        largeFileWarnMB: 0.001,
        largeFileReadonlyMB: 0.005,
        largeFilePreviewMB: 10
      }),
      'utf8'
    )
    await writeFile(
      join(userDataDir, 'session.json'),
      JSON.stringify({ files: [{ path: filePath }], activePath: filePath }),
      'utf8'
    )

    const harness = await launch(userDataDir, workDir)
    try {
      await expect(harness.page.locator('.tab.active .tab-name')).toHaveText('large.txt', {
        timeout: 20000
      })
      await expect(harness.page.locator('.tab.active .tab-badge')).toHaveText('只读')
      await expect(harness.page.locator('.status-bar')).toContainText('只读')
      await expect(harness.page.locator('.status-bar')).toContainText('大文件')
    } finally {
      await dispose(harness)
    }
  } finally {
    await rm(userDataDir, { recursive: true, force: true }).catch(() => undefined)
    await rm(workDir, { recursive: true, force: true }).catch(() => undefined)
  }
})

test('previews HTML safely and refreshes live', async () => {
  const harness = await launch()
  const filePath = join(harness.workDir, 'preview.html')

  try {
    await writeFile(
      filePath,
      `<!doctype html>
<html>
  <head>
    <title>Preview</title>
    <style>body { background: rgb(10, 20, 30); color: white; }</style>
  </head>
  <body>
    <h1 id="headline">Hello Preview</h1>
    <script>document.body.setAttribute('data-scripted', 'yes')</script>
  </body>
</html>
`,
      'utf8'
    )

    await openFile(harness, filePath)
    await expect(harness.page.locator('.tab.active .tab-name')).toHaveText('preview.html')

    await menu(harness, { id: 'view:togglePreview' })
    await expect(harness.page.locator('.preview-pane')).toBeVisible()

    const frame = harness.page.frameLocator('.preview-pane .preview-frame')
    await expect(frame.locator('#headline')).toHaveText('Hello Preview')

    const background = await frame
      .locator('body')
      .evaluate((element) => getComputedStyle(element).backgroundColor)
    expect(background).toBe('rgb(10, 20, 30)')
    expect(await frame.locator('body').getAttribute('data-scripted')).toBeNull()

    await menu(harness, { id: 'search:replace' })
    const dialog = harness.page.locator('.find-dialog')
    await dialog.locator('.field input[type="text"]').nth(0).fill('Hello Preview')
    await dialog.locator('.field input[type="text"]').nth(1).fill('Updated Preview')
    await dialog.getByRole('button', { name: '全部替换' }).click()

    await expect(frame.locator('#headline')).toHaveText('Updated Preview', { timeout: 8000 })
  } finally {
    await dispose(harness)
  }
})

test('auto-closes HTML tags while typing', async () => {
  const harness = await launch()
  const filePath = join(harness.workDir, 'tags.html')

  try {
    await writeFile(filePath, '<!doctype html>\n<html>\n<body>\n</body>\n</html>\n', 'utf8')
    await openFile(harness, filePath)
    await expect(harness.page.locator('.tab.active .tab-name')).toHaveText('tags.html')

    await harness.page.locator('.cm-content').click()
    await harness.page.keyboard.press('Control+Home')
    await harness.page.keyboard.press('ArrowDown')
    await harness.page.keyboard.press('ArrowDown')
    await harness.page.keyboard.press('End')
    await harness.page.keyboard.type('<div>')

    await expect(harness.page.locator('.cm-content')).toContainText('<div></div>')
  } finally {
    await dispose(harness)
  }
})

test('previews Markdown with GFM and opens local links', async () => {
  const harness = await launch()
  const workDir = harness.workDir
  const mdPath = join(workDir, 'note.md')
  const otherPath = join(workDir, 'other.md')
  const imageBase64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII='

  try {
    await writeFile(join(workDir, 'pic.png'), Buffer.from(imageBase64, 'base64'))
    await writeFile(otherPath, '# Other\n', 'utf8')
    await writeFile(
      mdPath,
      [
        '# Markdown 预览',
        '',
        '这是 **粗体** 文本。',
        '',
        '| 名称 | 值 |',
        '| --- | --- |',
        '| A | 1 |',
        '',
        '- [x] 已完成',
        '- [ ] 未完成',
        '',
        '```js',
        'const answer = 42',
        '```',
        '',
        '![dot](pic.png)',
        '',
        '[其他文档](other.md)',
        '',
        '## 小结',
        '',
        "<script>document.body.dataset.scripted = 'yes'</script>",
        ''
      ].join('\n'),
      'utf8'
    )

    await openFile(harness, mdPath)
    await expect(harness.page.locator('.tab.active .tab-name')).toHaveText('note.md')

    const preview = harness.page.locator('.preview-pane')
    await expect(preview).toBeVisible()
    await expect(preview.locator('.preview-title')).toHaveText('Markdown 预览')

    const frame = harness.page.frameLocator('.preview-pane .preview-frame')
    await expect(frame.locator('h1')).toHaveText('Markdown 预览')
    await expect(frame.locator('strong')).toHaveText('粗体')
    await expect(frame.locator('table')).toContainText('名称')
    await expect(frame.locator('input[type="checkbox"]')).toHaveCount(2)
    await expect(frame.locator('input[type="checkbox"]').first()).toBeChecked()
    await expect(frame.locator('pre.hljs')).toContainText('const answer = 42')
    expect(await frame.locator('.hljs-keyword').count()).toBeGreaterThan(0)

    const imageWidth = await frame
      .locator('img')
      .evaluate((image) => (image as HTMLImageElement).naturalWidth)
    expect(imageWidth).toBe(1)
    expect(await frame.locator('body').getAttribute('data-scripted')).toBeNull()

    const outlineButton = preview.getByRole('button', { name: '大纲' })
    const outline = harness.page.locator('.outline-menu')
    await expect(outline).toBeVisible()
    await expect(harness.page.locator('.outline-menu .outline-item')).toHaveCount(2)
    await expect(harness.page.locator('.outline-menu .outline-item').first()).toContainText(
      'Markdown 预览'
    )
    await harness.page.locator('.outline-menu .outline-item').nth(1).click()
    await expect(outline).toBeVisible()
    await outlineButton.click()
    await expect(outline).toBeHidden()
    await outlineButton.click()
    await expect(outline).toBeVisible()

    const copyButton = frame.locator('.code-copy-button').first()
    await copyButton.click({ force: true })
    await expect(copyButton).toHaveText('已复制')
    const clipboardText = await harness.app.evaluate(({ clipboard }) => clipboard.readText())
    expect(clipboardText).toContain('const answer = 42')

    await menu(harness, { id: 'search:replace' })
    const dialog = harness.page.locator('.find-dialog')
    await dialog.locator('.field input[type="text"]').nth(0).fill('Markdown 预览')
    await dialog.locator('.field input[type="text"]').nth(1).fill('更新后的预览')
    await dialog.getByRole('button', { name: '全部替换' }).click()
    await expect(frame.locator('h1')).toHaveText('更新后的预览', { timeout: 8000 })
    await dialog.locator('.find-header .icon-button').click()

    await frame.locator('a', { hasText: '其他文档' }).click()
    await expect(harness.page.locator('.tab.active .tab-name')).toHaveText('other.md')
  } finally {
    await dispose(harness)
  }
})

test('synchronizes scrolling between Markdown source and preview', async () => {
  const harness = await launch()
  const filePath = join(harness.workDir, 'scroll-sync.md')
  const lines = ['# Scroll Sync', '']
  for (let index = 1; index <= 60; index += 1) {
    lines.push(`## Section ${index}`, '', `Paragraph ${index}. `.repeat(12), '')
  }

  try {
    await writeFile(filePath, lines.join('\n'), 'utf8')
    await openFile(harness, filePath)
    await expect(harness.page.locator('.tab.active .tab-name')).toHaveText('scroll-sync.md')

    const scroller = harness.page.locator('.cm-scroller')
    const editorScrollTop = () => scroller.evaluate((element) => element.scrollTop)
    await scroller.evaluate((element) => {
      element.scrollTop = element.scrollHeight * 0.55
      element.dispatchEvent(new Event('scroll'))
    })

    const preview = harness.page.locator('.preview-pane')
    await expect(preview).toBeVisible()
    const frame = harness.page.frameLocator('.preview-pane .preview-frame')
    await expect(frame.locator('h1')).toHaveText('Scroll Sync')
    await expect(preview.locator('.preview-sync-button')).toHaveClass(/active/)

    const frameScrollY = () =>
      frame.locator('body').evaluate(() => window.scrollY)
    await expect.poll(frameScrollY, { timeout: 5000 }).toBeGreaterThan(1000)
    await harness.page.waitForTimeout(1200)

    // Source -> preview while the preview is already open.
    const initialPreviewY = await frameScrollY()
    await scroller.evaluate((element) => {
      element.scrollTop = element.scrollHeight * 0.8
      element.dispatchEvent(new Event('scroll'))
    })
    await expect.poll(frameScrollY, { timeout: 5000 }).toBeGreaterThan(initialPreviewY)
    await harness.page.waitForTimeout(1200)

    // Preview -> source: scrolling the preview back to the top returns the
    // editor to the top, then scrolling down moves it again.
    await frame.locator('body').evaluate(() => window.scrollTo(0, 0))
    await expect.poll(editorScrollTop, { timeout: 5000 }).toBeLessThan(5)

    await frame.locator('body').evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight)
    })
    await expect.poll(editorScrollTop, { timeout: 5000 }).toBeGreaterThan(100)

    // The header toggle disables synchronization.
    await preview.locator('.preview-sync-button').click()
    await expect(preview.locator('.preview-sync-button')).not.toHaveClass(/active/)
  } finally {
    await dispose(harness)
  }
})

test('opens Markdown preview from the tab context menu', async () => {
  const harness = await launch()
  const filePath = join(harness.workDir, 'menu-note.md')

  try {
    await writeFile(filePath, '# Context Preview\n\nHello from the tab menu.\n', 'utf8')
    await openFile(harness, filePath)
    await expect(harness.page.locator('.tab.active .tab-name')).toHaveText('menu-note.md')

    await harness.page.locator('.preview-pane button[title="关闭预览"]').click()
    await expect(harness.page.locator('.preview-pane')).toBeHidden()
    await harness.page.locator('.tab', { hasText: 'menu-note.md' }).click({ button: 'right' })
    await harness.page.locator('.context-menu button', { hasText: 'Markdown 预览' }).click()

    await expect(harness.page.locator('.preview-pane')).toBeVisible()
    await expect(harness.page.locator('.preview-pane .preview-title')).toHaveText('Markdown 预览')

    const frame = harness.page.frameLocator('.preview-pane .preview-frame')
    await expect(frame.locator('h1')).toHaveText('Context Preview')
  } finally {
    await dispose(harness)
  }
})

test('resizes the preview with the draggable splitter', async () => {
  const harness = await launch()
  const filePath = join(harness.workDir, 'resize.md')

  try {
    const longLine =
      '这是一段很长的中文内容，用来测试分栏变窄后编辑器是否会自动换行并适应新的宽度。'.repeat(8)
    await writeFile(filePath, `# Resize\n\n${longLine}\n`, 'utf8')
    await openFile(harness, filePath)
    await expect(harness.page.locator('.tab.active .tab-name')).toHaveText('resize.md')

    const preview = harness.page.locator('.preview-pane')
    await expect(preview).toBeVisible()
    const frame = harness.page.frameLocator('.preview-pane .preview-frame')
    await expect(frame.locator('h1')).toBeVisible()
    await harness.page.waitForTimeout(500)
    const before = await preview.boundingBox()
    const articleBefore = await frame.locator('.markdown-body').boundingBox()
    const resizer = harness.page.locator('.split-resizer')
    const box = await resizer.boundingBox()
    expect(before).not.toBeNull()
    expect(articleBefore).not.toBeNull()
    expect(box).not.toBeNull()
    if (!before || !articleBefore || !box) return

    await harness.page.mouse.move(box.x + box.width / 2, box.y + 40)
    await harness.page.mouse.down()
    await harness.page.mouse.move(box.x - 120, box.y + 40, { steps: 12 })
    await harness.page.mouse.up()
    await harness.page.waitForTimeout(500)

    const after = await preview.boundingBox()
    expect(after).not.toBeNull()
    expect(after!.width).toBeGreaterThan(before.width + 60)

    const layout = await harness.page.evaluate(() => {
      const scroller = document.querySelector('.editor-pane .cm-scroller')
      return scroller
        ? { clientWidth: scroller.clientWidth, scrollWidth: scroller.scrollWidth }
        : null
    })
    expect(layout).not.toBeNull()
    expect(layout!.scrollWidth).toBeLessThanOrEqual(layout!.clientWidth + 2)

    const articleAfter = await frame.locator('.markdown-body').boundingBox()
    expect(articleAfter).not.toBeNull()
    expect(articleAfter!.width).toBeGreaterThan(articleBefore.width + 40)

    const rightHandle = await resizer.boundingBox()
    if (rightHandle) {
      await harness.page.mouse.move(
        rightHandle.x + rightHandle.width / 2,
        rightHandle.y + 40
      )
      await harness.page.mouse.down()
      await harness.page.mouse.move(rightHandle.x + 140, rightHandle.y + 40, { steps: 12 })
      await harness.page.mouse.up()
      await harness.page.waitForTimeout(300)
      const narrowed = await preview.boundingBox()
      expect(narrowed).not.toBeNull()
      expect(narrowed!.width).toBeLessThan(after!.width - 40)
    }
  } finally {
    await dispose(harness)
  }
})

test('formats Markdown with the toolbar and keyboard shortcuts', async () => {
  const harness = await launch()
  const filePath = join(harness.workDir, 'toolbar.md')

  try {
    await writeFile(filePath, 'hello\n', 'utf8')
    await openFile(harness, filePath)
    await expect(harness.page.locator('.tab.active .tab-name')).toHaveText('toolbar.md')

    const toolbar = harness.page.locator('.markdown-toolbar')
    await expect(toolbar).toBeVisible()

    await harness.page.locator('.cm-content').click()
    await harness.page.keyboard.press('Control+a')
    await toolbar.locator('button[title="粗体 (Ctrl+B)"]').click()
    await expect(harness.page.locator('.cm-content')).toContainText('**hello**')

    await harness.page.keyboard.press('Control+z')
    await expect(harness.page.locator('.cm-content')).toContainText('hello')

    await harness.page.keyboard.press('Control+a')
    await harness.page.keyboard.press('Control+b')
    await expect(harness.page.locator('.cm-content')).toContainText('**hello**')

    await harness.page.keyboard.press('Control+z')
    await harness.page.keyboard.press('Control+End')
    await toolbar.locator('button[title="插入表格"]').click()
    await expect(harness.page.locator('.cm-content')).toContainText('| 列 1 | 列 2 |')
  } finally {
    await dispose(harness)
  }
})

test('pastes a clipboard image into assets and inserts Markdown', async () => {
  const harness = await launch()
  const filePath = join(harness.workDir, 'paste.md')
  const imageBase64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII='

  try {
    await writeFile(filePath, '# Paste\n\n', 'utf8')
    await openFile(harness, filePath)
    await expect(harness.page.locator('.tab.active .tab-name')).toHaveText('paste.md')

    await harness.page.locator('.cm-content').click()
    await harness.page.evaluate((base64) => {
      const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))
      const file = new File([bytes], 'paste.png', { type: 'image/png' })
      const transfer = new DataTransfer()
      transfer.items.add(file)
      const event = new Event('paste', { bubbles: true, cancelable: true })
      Object.defineProperty(event, 'clipboardData', { value: transfer })
      document.querySelector('.cm-content')?.dispatchEvent(event)
    }, imageBase64)

    await expect(harness.page.locator('.cm-content')).toContainText('![图片](assets/')

    const assets = await readdir(join(harness.workDir, 'assets'))
    expect(assets).toHaveLength(1)
    const bytes = await readFile(join(harness.workDir, 'assets', assets[0]))
    expect(bytes.subarray(0, 4).toString('hex')).toBe('89504e47')
  } finally {
    await dispose(harness)
  }
})

test('formats selected text from the editor context menu with colors', async () => {
  const harness = await launch()
  const filePath = join(harness.workDir, 'context.md')

  try {
    await writeFile(filePath, 'hello\n', 'utf8')
    await openFile(harness, filePath)
    await expect(harness.page.locator('.tab.active .tab-name')).toHaveText('context.md')

    const content = harness.page.locator('.cm-content')
    await content.click()
    await harness.page.keyboard.press('Control+a')
    const box = await content.boundingBox()
    expect(box).not.toBeNull()

    await harness.page.mouse.click(box!.x + 20, box!.y + 10, { button: 'right' })
    await expect(harness.page.locator('.editor-context-menu')).toBeVisible()
    await harness.page
      .locator('.editor-context-menu button', { hasText: '加粗' })
      .click()
    await expect(content).toContainText('**hello**')

    await harness.page.keyboard.press('Control+z')
    await harness.page.keyboard.press('Control+a')
    await harness.page.mouse.click(box!.x + 20, box!.y + 10, { button: 'right' })
    await expect(harness.page.locator('.editor-context-menu')).toBeVisible()
    await harness.page.locator('.editor-context-menu .color-swatch[title="红色"]').click()
    await expect(content).toContainText('<span style="color:#e11d48">hello</span>')

    const frame = harness.page.frameLocator('.preview-pane .preview-frame')
    const span = frame.locator('span[style]')
    await expect(span).toHaveCount(1)
    const color = await span.evaluate((element) => getComputedStyle(element).color)
    expect(color).toBe('rgb(225, 29, 72)')
  } finally {
    await dispose(harness)
  }
})

test('switches between light, eye-care and dark themes', async () => {
  const harness = await launch()
  const filePath = join(harness.workDir, 'theme.md')

  try {
    await writeFile(filePath, '# Theme Test\n\nBody text.\n', 'utf8')
    await openFile(harness, filePath)
    await expect(harness.page.locator('.tab.active .tab-name')).toHaveText('theme.md')
    const frame = harness.page.frameLocator('.preview-pane .preview-frame')
    await expect(frame.locator('h1')).toHaveText('Theme Test')

    const applyTheme = async (theme: string): Promise<void> => {
      await menu(harness, { id: 'settings:open' })
      const modal = harness.page.locator('.settings-modal')
      await expect(modal).toBeVisible()
      await modal.locator('select').first().selectOption(theme)
      await modal.getByRole('button', { name: '保存' }).click()
      await expect(modal).toBeHidden()
      await expect(harness.page.locator('html')).toHaveAttribute('data-theme', theme)
    }

    const appBackground = () =>
      harness.page.locator('.app').evaluate((element) => getComputedStyle(element).backgroundColor)
    const editorBackground = () =>
      harness.page
        .locator('.cm-editor')
        .evaluate((element) => getComputedStyle(element).backgroundColor)
    const frameBackground = () =>
      frame.locator('body').evaluate((element) => getComputedStyle(element).backgroundColor)

    await applyTheme('eye-care')
    expect(await appBackground()).toBe('rgb(231, 238, 225)')
    expect(await editorBackground()).toBe('rgb(247, 249, 242)')
    await expect.poll(frameBackground, { timeout: 5000 }).toBe('rgb(247, 249, 242)')

    await applyTheme('dark')
    expect(await appBackground()).toBe('rgb(17, 19, 23)')
    expect(await editorBackground()).toBe('rgb(27, 30, 36)')
    await expect.poll(frameBackground, { timeout: 5000 }).toBe('rgb(27, 30, 36)')
    expect(
      await harness.page
        .locator('.preview-frame')
        .evaluate((element) => getComputedStyle(element).backgroundColor)
    ).toBe('rgb(27, 30, 36)')

    await applyTheme('light')
    expect(await appBackground()).toBe('rgb(238, 240, 242)')
    await expect.poll(frameBackground, { timeout: 5000 }).toBe('rgb(255, 255, 255)')
  } finally {
    await dispose(harness)
  }
})

test('switches between the three Markdown reading styles', async () => {
  const harness = await launch()
  const filePath = join(harness.workDir, 'reading-style.md')

  try {
    await writeFile(filePath, '# Reading Style\n\nHello reading style.\n', 'utf8')
    await openFile(harness, filePath)
    await expect(harness.page.locator('.tab.active .tab-name')).toHaveText('reading-style.md')

    const select = harness.page.locator('.preview-reading-style')
    await expect(select).toBeVisible()
    const frame = harness.page.frameLocator('.preview-pane .preview-frame')
    await expect(frame.locator('h1')).toHaveText('Reading Style')

    await select.selectOption('book')
    await expect
      .poll(async () =>
        frame
          .locator('body')
          .evaluate((element) => getComputedStyle(element).fontFamily)
          .then((family) => family.includes('Noto Serif SC'))
      )
      .toBe(true)

    const bookIndent = await frame
      .locator('.markdown-body > p')
      .first()
      .evaluate((element) => getComputedStyle(element).textIndent)
    expect(bookIndent).toBe('36px')
    const bookWidth = await frame
      .locator('.markdown-body')
      .evaluate((element) => getComputedStyle(element).maxWidth)
    expect(bookWidth).toBe('760px')

    await select.selectOption('magazine')
    await expect
      .poll(async () =>
        frame
          .locator('body')
          .evaluate((element) => getComputedStyle(element).fontFamily)
          .then((family) => family.includes('Charter'))
      )
      .toBe(true)

    const magazineSize = await frame
      .locator('body')
      .evaluate((element) => getComputedStyle(element).fontSize)
    expect(magazineSize).toBe('19px')
    const magazineWidth = await frame
      .locator('.markdown-body')
      .evaluate((element) => getComputedStyle(element).maxWidth)
    expect(magazineWidth).toBe('780px')
  } finally {
    await dispose(harness)
  }
})

test('prefills find from selection and allows moving the find dialog', async () => {
  const harness = await launch()
  const filePath = join(harness.workDir, 'find-selection.md')

  try {
    await writeFile(filePath, 'hello world\n', 'utf8')
    await openFile(harness, filePath)
    await expect(harness.page.locator('.tab.active .tab-name')).toHaveText('find-selection.md')

    await harness.page.locator('.cm-content').click()
    await harness.page.keyboard.press('Control+a')
    await menu(harness, { id: 'search:find' })

    const dialog = harness.page.locator('.find-dialog')
    await expect(dialog).toBeVisible()
    const queryInput = dialog.locator('.field input[type="text"]').first()
    await expect(queryInput).toHaveValue('hello world')

    const before = await dialog.boundingBox()
    const grip = await harness.page.locator('.find-drag-handle').boundingBox()
    expect(before).not.toBeNull()
    expect(grip).not.toBeNull()
    if (!before || !grip) return

    await harness.page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2)
    await harness.page.mouse.down()
    await harness.page.mouse.move(grip.x - 120, grip.y + 80, { steps: 12 })
    await harness.page.mouse.up()
    await harness.page.waitForTimeout(300)

    const after = await dialog.boundingBox()
    expect(after).not.toBeNull()
    expect(after!.x).toBeLessThan(before.x - 60)
    expect(after!.y).toBeGreaterThan(before.y + 40)
  } finally {
    await dispose(harness)
  }
})

test('shows all current-document matches in a bottom panel', async () => {
  const harness = await launch()
  const filePath = join(harness.workDir, 'find-all.md')

  try {
    await writeFile(
      filePath,
      ['needle one', 'middle', 'needle two', 'needle three', ''].join('\n'),
      'utf8'
    )
    await openFile(harness, filePath)
    await expect(harness.page.locator('.tab.active .tab-name')).toHaveText('find-all.md')

    await menu(harness, { id: 'search:find' })
    const dialog = harness.page.locator('.find-dialog')
    await dialog.locator('.field input[type="text"]').first().fill('needle')
    await dialog.getByRole('button', { name: '查找全部' }).click()

    const panel = harness.page.locator('.doc-results-panel')
    await expect(panel).toBeVisible()
    await expect(panel.locator('.result-row')).toHaveCount(3)
    await expect(panel.locator('.results-summary')).toContainText('3 处')

    const dock = harness.page.locator('.results-dock')
    const before = await dock.boundingBox()
    const resizer = await harness.page.locator('.results-resizer').boundingBox()
    expect(before).not.toBeNull()
    expect(resizer).not.toBeNull()
    if (before && resizer) {
      await harness.page.mouse.move(resizer.x + 40, resizer.y + 3)
      await harness.page.mouse.down()
      await harness.page.mouse.move(resizer.x + 40, resizer.y - 80, { steps: 10 })
      await harness.page.mouse.up()
      await harness.page.waitForTimeout(300)
      const after = await dock.boundingBox()
      expect(after).not.toBeNull()
      expect(after!.height).toBeGreaterThan(before.height + 40)
    }

    await panel.locator('.result-row').nth(1).click()
    await expect(harness.page.locator('.status-bar')).toContainText('行 3')

    await panel.locator('.icon-button').click()
    await expect(panel).toBeHidden()
  } finally {
    await dispose(harness)
  }
})

test('keeps Markdown preview scrollable after resizing the split', async () => {
  const harness = await launch()
  const filePath = join(harness.workDir, 'scroll.md')

  try {
    const paragraphs = Array.from({ length: 60 }, (_, index) => [
      `## 段落 ${index + 1}`,
      '',
      `这是第 ${index + 1} 段用于测试预览滚动的内容。`.repeat(3)
    ]).flat()
    await writeFile(filePath, ['# 滚动测试', '', ...paragraphs, ''].join('\n'), 'utf8')
    await openFile(harness, filePath)
    await expect(harness.page.locator('.tab.active .tab-name')).toHaveText('scroll.md')

    const frame = harness.page.frameLocator('.preview-pane .preview-frame')
    await expect(frame.locator('h1')).toHaveText('滚动测试')
    await harness.page.waitForTimeout(500)

    const resizer = await harness.page.locator('.split-resizer').boundingBox()
    expect(resizer).not.toBeNull()
    if (resizer) {
      await harness.page.mouse.move(resizer.x + 3, resizer.y + 100)
      await harness.page.mouse.down()
      await harness.page.mouse.move(resizer.x - 100, resizer.y + 100, { steps: 10 })
      await harness.page.mouse.up()
    }

    await expect(harness.page.locator('.editor-split')).not.toHaveClass(/resizing/)
    const pointerEvents = await harness.page
      .locator('.preview-frame')
      .evaluate((element) => getComputedStyle(element).pointerEvents)
    expect(pointerEvents).toBe('auto')

    const metrics = await frame.locator('body').evaluate(() => ({
      scrollHeight: document.documentElement.scrollHeight,
      clientHeight: document.documentElement.clientHeight
    }))
    expect(metrics.scrollHeight).toBeGreaterThan(metrics.clientHeight)

    const scrollTop = await frame.locator('body').evaluate(() => {
      window.scrollTo(0, 500)
      return Math.max(
        document.documentElement.scrollTop,
        document.body.scrollTop,
        window.scrollY
      )
    })
    expect(scrollTop).toBeGreaterThan(0)
  } finally {
    await dispose(harness)
  }
})
