import { BrowserWindow, dialog, ipcMain, shell } from 'electron'
import type { BrowserWindow as BrowserWindowType } from 'electron'
import type {
  FileStat,
  MessageOptions,
  SaveFileOptions,
  WatchedFile
} from '@shared/types'
import { checkEncodingLoss, readTextFile, writeTextFile } from '../encoding'
import type { FileWatcher } from '../watcher'

const OPEN_FILTERS = [
  { name: '所有文件', extensions: ['*'] },
  {
    name: '文本与代码文件',
    extensions: [
      'txt',
      'log',
      'md',
      'markdown',
      'c',
      'h',
      'cpp',
      'hpp',
      'js',
      'ts',
      'jsx',
      'tsx',
      'json',
      'html',
      'css',
      'py',
      'java',
      'xml',
      'sql',
      'sh',
      'yaml',
      'yml',
      'ini',
      'conf'
    ]
  }
]

function parentWindow(event: Electron.IpcMainInvokeEvent): BrowserWindowType | null {
  return BrowserWindow.fromWebContents(event.sender)
}

export function registerFileIpc(watcher: FileWatcher): void {
  ipcMain.handle('file:stat', async (_event, filePath: unknown): Promise<FileStat> => {
    if (typeof filePath !== 'string' || !filePath) throw new Error('无效的文件路径')
    const { promises: fs } = await import('node:fs')
    const stat = await fs.stat(filePath)
    return { size: stat.size, mtimeMs: stat.mtimeMs, isFile: stat.isFile() }
  })

  ipcMain.handle('file:openDialog', async (event): Promise<string[]> => {
    const parent = parentWindow(event)
    const result = parent
      ? await dialog.showOpenDialog(parent, {
          title: '打开文件',
          properties: ['openFile', 'multiSelections'],
          filters: OPEN_FILTERS
        })
      : await dialog.showOpenDialog({
          title: '打开文件',
          properties: ['openFile', 'multiSelections'],
          filters: OPEN_FILTERS
        })
    return result.canceled ? [] : result.filePaths
  })

  ipcMain.handle('file:openDirectoryDialog', async (event): Promise<string | null> => {
    const parent = parentWindow(event)
    const options: Electron.OpenDialogOptions = {
      title: '选择查找目录',
      properties: ['openDirectory']
    }
    const result = parent
      ? await dialog.showOpenDialog(parent, options)
      : await dialog.showOpenDialog(options)
    return result.canceled || !result.filePaths[0] ? null : result.filePaths[0]
  })

  ipcMain.handle('file:saveAsDialog', async (event, defaultName: unknown): Promise<string | null> => {
    const name = typeof defaultName === 'string' && defaultName ? defaultName : '未命名.txt'
    const parent = parentWindow(event)
    const options = {
      title: '另存为',
      defaultPath: name,
      filters: [
        { name: '文本文件', extensions: ['txt', 'md', 'log'] },
        { name: '所有文件', extensions: ['*'] }
      ]
    }
    const result = parent
      ? await dialog.showSaveDialog(parent, options)
      : await dialog.showSaveDialog(options)
    return result.canceled || !result.filePath ? null : result.filePath
  })

  ipcMain.handle('file:read', async (_event, filePath: unknown, options: unknown) => {
    if (typeof filePath !== 'string' || !filePath) throw new Error('无效的文件路径')
    const result = await readTextFile(filePath, options && typeof options === 'object' ? options : {})
    watcher.noteMtime(result.path, result.meta.mtimeMs)
    return result
  })

  ipcMain.handle(
    'file:save',
    async (_event, filePath: unknown, text: unknown, options: unknown) => {
      if (typeof filePath !== 'string' || !filePath) throw new Error('无效的文件路径')
      if (typeof text !== 'string') throw new Error('无效的文件内容')
      const result = await writeTextFile(filePath, text, options as SaveFileOptions)
      watcher.noteMtime(filePath, result.mtimeMs)
      return result
    }
  )

  ipcMain.handle(
    'file:checkEncoding',
    async (_event, text: unknown, options: unknown) => {
      if (typeof text !== 'string') throw new Error('无效的文件内容')
      return { lossy: checkEncodingLoss(text, options as SaveFileOptions) }
    }
  )

  ipcMain.handle('files:setWatched', (_event, files: unknown) => {
    if (Array.isArray(files)) {
      watcher.setFiles(
        files.filter(
          (file): file is WatchedFile =>
            !!file &&
            typeof file === 'object' &&
            typeof (file as WatchedFile).path === 'string' &&
            typeof (file as WatchedFile).mtimeMs === 'number'
        )
      )
    }
  })

  ipcMain.handle('dialog:message', async (event, options: unknown): Promise<number> => {
    const opts = (options ?? {}) as MessageOptions
    const parent = parentWindow(event)
    const messageOptions: Electron.MessageBoxOptions = {
      type: opts.type ?? 'info',
      title: opts.title ?? 'OpenNote',
      message: opts.message ?? '',
      detail: opts.detail,
      buttons: opts.buttons && opts.buttons.length > 0 ? opts.buttons : ['确定'],
      defaultId: opts.defaultId ?? 0,
      cancelId: opts.cancelId,
      noLink: opts.noLink ?? true
    }
    const result = parent
      ? await dialog.showMessageBox(parent, messageOptions)
      : await dialog.showMessageBox(messageOptions)
    return result.response
  })

  ipcMain.handle('shell:showItemInFolder', (_event, filePath: unknown) => {
    if (typeof filePath === 'string' && filePath) shell.showItemInFolder(filePath)
  })
}
