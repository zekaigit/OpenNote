import { app, BrowserWindow, clipboard, ipcMain, nativeTheme, screen, shell } from 'electron'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { Settings, ThemeId, UiState, WindowBounds } from '@shared/types'
import {
  addRecentFile,
  clearRecentFiles,
  flushSettings,
  getSettings,
  loadSettings,
  updateSettings
} from './settings'
import { FileWatcher } from './watcher'
import { registerFileIpc } from './ipc/files'
import { disposeSearchJobs, registerSearchIpc } from './ipc/search'
import { rebuildMenu, setMenuUiState } from './menu'
import { loadSessionFile, saveSessionFile } from './session'
import { saveImageFile } from './images'
import { findFileArgument } from './fileArguments'

app.setName('OpenNote')
app.setAppUserModelId('com.opennote.app')
if (process.env.OPENNOTE_USER_DATA) {
  app.setPath('userData', process.env.OPENNOTE_USER_DATA)
}

let mainWindow: BrowserWindow | null = null
let watcher: FileWatcher | null = null
let allowClose = false
const pendingOpenPaths: string[] = []

function focusMainWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed()) return
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
}

function openExternalFile(filePath: string): void {
  focusMainWindow()
  if (!mainWindow || mainWindow.isDestroyed() || mainWindow.webContents.isLoading()) {
    if (!pendingOpenPaths.includes(filePath)) pendingOpenPaths.push(filePath)
    return
  }
  mainWindow.webContents.send('menu:action', { id: 'file:openPath', arg: filePath })
}

function flushPendingOpenPaths(): void {
  if (pendingOpenPaths.length === 0) return
  const paths = pendingOpenPaths.splice(0)
  setTimeout(() => {
    const win = mainWindow
    if (!win || win.isDestroyed()) return
    for (const filePath of paths) {
      win.webContents.send('menu:action', { id: 'file:openPath', arg: filePath })
    }
  }, 800)
}

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', (_event, commandLine, workingDirectory) => {
    focusMainWindow()
    const filePath = findFileArgument(commandLine, workingDirectory)
    if (filePath) openExternalFile(filePath)
  })

  app.whenReady().then(() => {
    const initialFile = app.isPackaged ? findFileArgument(process.argv, process.cwd()) : null
    if (initialFile) pendingOpenPaths.push(initialFile)
    loadSettings()
    createWindow()
    registerIpc()
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow()
        registerIpc()
      }
    })
  })

  app.on('window-all-closed', () => {
    flushSettings()
    app.quit()
  })

  app.on('before-quit', () => {
    flushSettings()
  })
}

const THEME_BACKGROUND: Record<ThemeId, string> = {
  light: '#eef0f2',
  'eye-care': '#e7eee1',
  dark: '#111317'
}

function themeBackground(theme: ThemeId): string {
  return THEME_BACKGROUND[theme] ?? THEME_BACKGROUND.light
}

function applyNativeTheme(theme: ThemeId): void {
  nativeTheme.themeSource = theme === 'dark' ? 'dark' : 'light'
}

function createWindow(): void {
  const settings = getSettings()
  applyNativeTheme(settings.theme)
  const bounds = safeWindowBounds(settings.windowBounds)
  const shouldMaximize = settings.windowBounds?.maximized ?? true
  const devIcon = join(__dirname, '../../resources/icon.ico')

  mainWindow = new BrowserWindow({
    width: bounds.width,
    height: bounds.height,
    x: bounds.x,
    y: bounds.y,
    minWidth: 720,
    minHeight: 480,
    show: false,
    title: 'OpenNote',
    ...(existsSync(devIcon) ? { icon: devIcon } : {}),
    backgroundColor: themeBackground(settings.theme),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false
    }
  })

  watcher = new FileWatcher(mainWindow.webContents)

  const hideWindow = process.env.OPENNOTE_HIDE_WINDOW === '1'
  mainWindow.once('ready-to-show', () => {
    if (hideWindow) return
    if (shouldMaximize) mainWindow?.maximize()
    mainWindow?.show()
  })

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  mainWindow.webContents.on('will-navigate', (event) => {
    event.preventDefault()
  })

  mainWindow.webContents.on('render-process-gone', () => {
    allowClose = true
    mainWindow?.close()
  })

  mainWindow.on('close', (event) => {
    const win = mainWindow
    if (!win) return
    saveWindowBounds(win)
    if (!allowClose) {
      event.preventDefault()
      win.webContents.send('app:requestClose')
    }
  })

  mainWindow.on('closed', () => {
    watcher?.dispose()
    watcher = null
    disposeSearchJobs()
    mainWindow = null
  })

  const rendererUrl = process.env['ELECTRON_RENDERER_URL']
  if (rendererUrl) {
    void mainWindow.loadURL(rendererUrl)
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  rebuildMenu(mainWindow)

  mainWindow.webContents.once('did-finish-load', () => {
    flushPendingOpenPaths()
  })
}

function registerIpc(): void {
  if (!watcher) return
  registerFileIpc(watcher)
  registerSearchIpc()

  ipcMain.handle('settings:get', () => getSettings())

  ipcMain.handle('settings:set', (event, patch: Partial<Settings>) => {
    const next = updateSettings(patch ?? {})
    const win = BrowserWindow.fromWebContents(event.sender)
    if (win) {
      applyNativeTheme(next.theme)
      win.setBackgroundColor(themeBackground(next.theme))
      rebuildMenu(win)
    }
    return next
  })

  ipcMain.handle('recent:add', (event, filePath: unknown) => {
    const next = typeof filePath === 'string' && filePath ? addRecentFile(filePath) : getSettings()
    const win = BrowserWindow.fromWebContents(event.sender)
    if (win) rebuildMenu(win)
    return next
  })

  ipcMain.handle('recent:clear', (event) => {
    const next = clearRecentFiles()
    const win = BrowserWindow.fromWebContents(event.sender)
    if (win) rebuildMenu(win)
    return next
  })

  ipcMain.handle('ui:state', (event, state: UiState) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (win && state) setMenuUiState(win, state)
  })

  ipcMain.handle('session:get', () => loadSessionFile())

  ipcMain.handle('session:save', (_event, data) => {
    if (data && Array.isArray(data.files)) saveSessionFile(data)
  })

  ipcMain.handle('app:confirmClose', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    allowClose = true
    if (win) win.close()
  })

  ipcMain.handle('app:getVersion', () => app.getVersion())

  ipcMain.handle('clipboard:writeText', (_event, text: unknown) => {
    if (typeof text === 'string') clipboard.writeText(text)
  })

  ipcMain.handle('file:saveImage', async (_event, payload: unknown) => {
    const data = (payload ?? {}) as { data?: unknown; mimeType?: unknown; sourcePath?: unknown }
    if (typeof data.mimeType !== 'string' || typeof data.sourcePath !== 'string') {
      throw new Error('图片参数无效')
    }
    if (!(data.data instanceof ArrayBuffer) && !ArrayBuffer.isView(data.data)) {
      throw new Error('图片数据无效')
    }
    return saveImageFile(data.data as Uint8Array | ArrayBuffer, data.mimeType, data.sourcePath)
  })

  ipcMain.handle('shell:openInBrowser', async (_event, filePath: unknown) => {
    if (typeof filePath !== 'string' || !filePath) throw new Error('无效的文件路径')
    await shell.openExternal(pathToFileURL(filePath).toString())
  })

  ipcMain.handle('shell:openExternalUrl', async (_event, rawUrl: unknown) => {
    if (typeof rawUrl !== 'string') return
    let url: URL
    try {
      url = new URL(rawUrl)
    } catch {
      return
    }
    if (!['http:', 'https:', 'mailto:'].includes(url.protocol)) return
    await shell.openExternal(url.toString())
  })
}

function saveWindowBounds(win: BrowserWindow): void {
  try {
    const maximized = win.isMaximized() || win.isFullScreen()
    const bounds = maximized ? win.getNormalBounds() : win.getBounds()
    updateSettings({ windowBounds: { ...bounds, maximized } })
  } catch {
    // Ignore bounds persistence failures.
  }
}

function safeWindowBounds(
  bounds: WindowBounds | undefined
): { x?: number; y?: number; width: number; height: number } {
  const width = Math.max(720, Math.min(bounds?.width ?? 1200, 5000))
  const height = Math.max(480, Math.min(bounds?.height ?? 800, 4000))

  if (!bounds || !Number.isFinite(bounds.x) || !Number.isFinite(bounds.y)) {
    return { width, height }
  }

  const visible = screen.getAllDisplays().some((display) => {
    const area = display.workArea
    return (
      bounds.x < area.x + area.width &&
      bounds.x + width > area.x &&
      bounds.y < area.y + area.height &&
      bounds.y + height > area.y
    )
  })

  return visible ? { x: bounds.x, y: bounds.y, width, height } : { width, height }
}
