import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type {
  EncodingCheckResult,
  ExternalChangeEvent,
  FileStat,
  MenuAction,
  MessageOptions,
  OpenNoteApi,
  ReadFileOptions,
  ReadFileResult,
  SaveFileOptions,
  SaveFileResult,
  SavedImage,
  SearchEvent,
  SearchInFilesOptions,
  SessionData,
  Settings,
  UiState,
  WatchedFile
} from '@shared/types'

function subscribe<T>(channel: string, callback: (payload: T) => void): () => void {
  const listener = (_event: Electron.IpcRendererEvent, payload: T): void => callback(payload)
  ipcRenderer.on(channel, listener)
  return () => {
    ipcRenderer.removeListener(channel, listener)
  }
}

const api: OpenNoteApi = {
  openFileDialog: () => ipcRenderer.invoke('file:openDialog') as Promise<string[]>,
  openDirectoryDialog: () =>
    ipcRenderer.invoke('file:openDirectoryDialog') as Promise<string | null>,
  statFile: (filePath: string) => ipcRenderer.invoke('file:stat', filePath) as Promise<FileStat>,
  readFile: (filePath: string, options?: ReadFileOptions) =>
    ipcRenderer.invoke('file:read', filePath, options) as Promise<ReadFileResult>,
  saveFile: (filePath: string, text: string, options: SaveFileOptions) =>
    ipcRenderer.invoke('file:save', filePath, text, options) as Promise<SaveFileResult>,
  saveImage: (data: ArrayBuffer, mimeType: string, sourcePath: string) =>
    ipcRenderer.invoke('file:saveImage', { data, mimeType, sourcePath }) as Promise<SavedImage>,
  checkEncoding: (text: string, options: SaveFileOptions) =>
    ipcRenderer.invoke('file:checkEncoding', text, options) as Promise<EncodingCheckResult>,
  saveAsDialog: (defaultName: string) =>
    ipcRenderer.invoke('file:saveAsDialog', defaultName) as Promise<string | null>,
  showMessage: (options: MessageOptions) =>
    ipcRenderer.invoke('dialog:message', options) as Promise<number>,
  getSettings: () => ipcRenderer.invoke('settings:get') as Promise<Settings>,
  setSettings: (patch: Partial<Settings>) =>
    ipcRenderer.invoke('settings:set', patch) as Promise<Settings>,
  addRecentFile: (filePath: string) =>
    ipcRenderer.invoke('recent:add', filePath) as Promise<Settings>,
  clearRecentFiles: () => ipcRenderer.invoke('recent:clear') as Promise<Settings>,
  setWatchedFiles: (files: WatchedFile[]) =>
    ipcRenderer.invoke('files:setWatched', files) as Promise<void>,
  setUiState: (state: UiState) => ipcRenderer.invoke('ui:state', state) as Promise<void>,
  getSession: () => ipcRenderer.invoke('session:get') as Promise<SessionData | null>,
  saveSession: (data: SessionData) =>
    ipcRenderer.invoke('session:save', data) as Promise<void>,
  searchInFiles: (options: SearchInFilesOptions) =>
    ipcRenderer.invoke('search:inFilesStart', options) as Promise<string>,
  cancelSearch: (jobId: string) =>
    ipcRenderer.invoke('search:inFilesCancel', jobId) as Promise<void>,
  confirmClose: () => ipcRenderer.invoke('app:confirmClose') as Promise<void>,
  getVersion: () => ipcRenderer.invoke('app:getVersion') as Promise<string>,
  showItemInFolder: (filePath: string) =>
    ipcRenderer.invoke('shell:showItemInFolder', filePath) as Promise<void>,
  openInBrowser: (filePath: string) =>
    ipcRenderer.invoke('shell:openInBrowser', filePath) as Promise<void>,
  openExternalUrl: (url: string) =>
    ipcRenderer.invoke('shell:openExternalUrl', url) as Promise<void>,
  copyText: (text: string) => ipcRenderer.invoke('clipboard:writeText', text) as Promise<void>,
  getPathForFile: (file: File) => {
    try {
      return webUtils.getPathForFile(file)
    } catch {
      return (file as File & { path?: string }).path ?? ''
    }
  },
  onMenuAction: (callback: (action: MenuAction) => void) =>
    subscribe<MenuAction>('menu:action', callback),
  onSearchEvent: (callback: (event: SearchEvent) => void) =>
    subscribe<SearchEvent>('search:event', callback),
  onExternalChange: (callback: (event: ExternalChangeEvent) => void) =>
    subscribe<ExternalChangeEvent>('file:externalChange', callback),
  onRequestClose: (callback: () => void) => subscribe<void>('app:requestClose', callback)
}

contextBridge.exposeInMainWorld('api', api)
