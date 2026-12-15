export type EncodingId =
  | 'utf-8'
  | 'utf-8-bom'
  | 'utf-16le'
  | 'utf-16be'
  | 'utf-32le'
  | 'utf-32be'
  | 'gb18030'
  | 'big5'
  | 'shift_jis'
  | 'euc-kr'
  | 'windows-1252'
  | 'iso-8859-1'

export type EolId = 'CRLF' | 'LF' | 'CR'

export type ThemeId = 'light' | 'eye-care' | 'dark'

export type MarkdownReadingStyle = 'github' | 'book' | 'magazine'

export interface WindowBounds {
  x: number
  y: number
  width: number
  height: number
  maximized?: boolean
}

export interface Settings {
  theme: ThemeId
  fontFamily: string
  fontSize: number
  tabSize: number
  insertSpaces: boolean
  wordWrap: boolean
  wrapInPreview: boolean
  syncScroll: boolean
  markdownOutlineOpen: boolean
  markdownReadingStyle: MarkdownReadingStyle
  showLineNumbers: boolean
  showFoldGutter: boolean
  highlightActiveLine: boolean
  previewRatio: number
  resultsPanelHeight: number
  autoDetectEncoding: boolean
  defaultEncoding: EncodingId
  defaultEol: EolId | 'auto'
  restoreSession: boolean
  recentFiles: string[]
  maxRecentFiles: number
  largeFileWarnMB: number
  largeFileReadonlyMB: number
  largeFilePreviewMB: number
  findHistory: string[]
  findInFilesHistory: string[]
  excludeDirs: string[]
  lastFindDirectory: string
  windowBounds?: WindowBounds
}

export interface FileStat {
  size: number
  mtimeMs: number
  isFile: boolean
}

export interface ReadFileOptions {
  /** Re-interpret the file using this encoding instead of auto detection. */
  encoding?: EncodingId
  /** Open binary files as text without the renderer asking again. */
  forceText?: boolean
  /** Only read the first N bytes (large file preview). */
  previewBytes?: number
}

export interface FileMeta {
  encoding: EncodingId
  hasBOM: boolean
  confidence: number
  eol: EolId
  mixedEol: boolean
  size: number
  mtimeMs: number
  isBinary: boolean
  /** Number of bytes actually read when the file was truncated. */
  truncated?: number
}

export interface ReadFileResult {
  path: string
  text: string
  meta: FileMeta
}

export interface SaveFileOptions {
  encoding: EncodingId
  hasBOM: boolean
  eol: EolId
}

export interface SaveFileResult {
  mtimeMs: number
  size: number
  /** True when some characters could not be represented in the target encoding. */
  lossy: boolean
}

export interface SavedImage {
  absolutePath: string
  relativePath: string
}

export interface EncodingCheckResult {
  lossy: boolean
}

export interface MessageOptions {
  type?: 'none' | 'info' | 'error' | 'question' | 'warning'
  title?: string
  message: string
  detail?: string
  buttons?: string[]
  defaultId?: number
  cancelId?: number
  noLink?: boolean
}

export interface SessionData {
  files: { path: string }[]
  activePath?: string
}

export interface WatchedFile {
  path: string
  mtimeMs: number
}

export interface ExternalChangeEvent {
  path: string
  mtimeMs: number
}

export interface UiState {
  hasTab: boolean
  fileName: string | null
  filePath: string | null
  dirty: boolean
  encoding: EncodingId
  hasBOM: boolean
  eol: EolId
  languageId: string
  wordWrap: boolean
  showLineNumbers: boolean
  showFoldGutter: boolean
  readOnly: boolean
  previewOpen: boolean
}

export type MenuActionId =
  | 'file:new'
  | 'file:open'
  | 'file:openPath'
  | 'file:save'
  | 'file:saveAs'
  | 'file:close'
  | 'file:closeOthers'
  | 'file:closeAll'
  | 'file:clearRecent'
  | 'file:quit'
  | 'edit:undo'
  | 'edit:redo'
  | 'edit:duplicateLine'
  | 'edit:deleteLine'
  | 'edit:moveLineUp'
  | 'edit:moveLineDown'
  | 'edit:selectAll'
  | 'search:find'
  | 'search:replace'
  | 'search:findNext'
  | 'search:findPrevious'
  | 'search:goto'
  | 'search:findInFiles'
  | 'view:toggleWrap'
  | 'view:toggleLineNumbers'
  | 'view:toggleFold'
  | 'view:zoomIn'
  | 'view:zoomOut'
  | 'view:zoomReset'
  | 'view:toggleFullScreen'
  | 'view:togglePreview'
  | 'view:openInBrowser'
  | 'encoding:reopen'
  | 'encoding:convert'
  | 'encoding:toggleBOM'
  | 'eol:set'
  | 'language:set'
  | 'language:auto'
  | 'settings:open'
  | 'help:shortcuts'
  | 'help:about'

export interface MenuAction {
  id: MenuActionId
  arg?: string
}

export interface SearchInFilesOptions {
  query: string
  directory: string
  mask: string
  subdirectories: boolean
  caseSensitive: boolean
  wholeWord: boolean
  regex: boolean
  maxResults: number
  maxFileSizeMB: number
  excludeDirs: string[]
}

export interface SearchMatch {
  file: string
  line: number
  column: number
  lineText: string
  matchStart: number
  matchLength: number
}

export interface SearchBatchEvent {
  type: 'batch'
  jobId: string
  matches: SearchMatch[]
  filesScanned: number
  totalMatches: number
  truncated: boolean
}

export interface SearchDoneEvent {
  type: 'done'
  jobId: string
  filesScanned: number
  totalMatches: number
  truncated: boolean
  cancelled: boolean
  error?: string
}

export type SearchEvent = SearchBatchEvent | SearchDoneEvent

export interface OpenNoteApi {
  openFileDialog(): Promise<string[]>
  openDirectoryDialog(): Promise<string | null>
  statFile(path: string): Promise<FileStat>
  readFile(path: string, options?: ReadFileOptions): Promise<ReadFileResult>
  saveFile(path: string, text: string, options: SaveFileOptions): Promise<SaveFileResult>
  saveImage(data: ArrayBuffer, mimeType: string, sourcePath: string): Promise<SavedImage>
  checkEncoding(text: string, options: SaveFileOptions): Promise<EncodingCheckResult>
  saveAsDialog(defaultName: string): Promise<string | null>
  showMessage(options: MessageOptions): Promise<number>
  getSettings(): Promise<Settings>
  setSettings(patch: Partial<Settings>): Promise<Settings>
  addRecentFile(path: string): Promise<Settings>
  clearRecentFiles(): Promise<Settings>
  setWatchedFiles(files: WatchedFile[]): Promise<void>
  setUiState(state: UiState): Promise<void>
  getSession(): Promise<SessionData | null>
  saveSession(data: SessionData): Promise<void>
  searchInFiles(options: SearchInFilesOptions): Promise<string>
  cancelSearch(jobId: string): Promise<void>
  confirmClose(): Promise<void>
  getVersion(): Promise<string>
  showItemInFolder(path: string): Promise<void>
  openInBrowser(path: string): Promise<void>
  openExternalUrl(url: string): Promise<void>
  copyText(text: string): Promise<void>
  getPathForFile(file: File): string
  onMenuAction(callback: (action: MenuAction) => void): () => void
  onSearchEvent(callback: (event: SearchEvent) => void): () => void
  onExternalChange(callback: (event: ExternalChangeEvent) => void): () => void
  onRequestClose(callback: () => void): () => void
}
