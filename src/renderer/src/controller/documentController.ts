import type { EncodingId, EolId, Settings } from '@shared/types'
import { defaultBOMForEncoding, encodingLabel } from '@shared/encodings'
import { basename, samePath } from '@shared/paths'
import { detectLanguageId } from '@shared/languages'
import { useEditorStore } from '../store/editorStore'
import type { TabInfo } from '../store/editorStore'
import { deleteEditorState, getEditorState, setEditorState } from '../editor/stateCache'
import { createEditorState, stateWithLanguage } from '../editor/setup'
import { emitDocumentChanged } from '../editor/docEvents'
import {
  consumePendingReveal,
  getCurrentView,
  revealInView,
  setPendingReveal
} from '../editor/viewRegistry'
import type { RevealTarget } from '../editor/viewRegistry'
import { freezeSession, loadSession, saveSession } from '../session'

const PREVIEW_BYTES = 10 * 1024 * 1024
const MB = 1024 * 1024

let untitledCounter = 1

function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function currentSettings(): Settings | null {
  return useEditorStore.getState().settings
}

function formatSize(bytes: number): string {
  if (bytes >= MB) return `${(bytes / MB).toFixed(1)} MB`
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${bytes} B`
}

async function showError(title: string, error: unknown): Promise<void> {
  await window.api.showMessage({
    type: 'error',
    title,
    message: title,
    detail: error instanceof Error ? error.message : String(error),
    buttons: ['确定']
  })
}

export function createUntitledTab(): void {
  const settings = currentSettings()
  if (!settings) return

  const encoding = settings.defaultEncoding
  const hasBOM = encoding === 'utf-8-bom' || defaultBOMForEncoding(encoding)
  const eol: EolId = settings.defaultEol === 'auto' ? 'CRLF' : settings.defaultEol
  const id = newId()
  const fileName = `未命名 ${untitledCounter++}`
  const state = createEditorState('', {
    languageId: 'plaintext',
    readOnly: false,
    settings
  })
  setEditorState(id, state)

  const tab: TabInfo = {
    id,
    filePath: null,
    fileName,
    encoding,
    hasBOM,
    eol,
    mixedEol: false,
    languageId: 'plaintext',
    dirty: false,
    readOnly: false,
    largeMode: false,
    mtimeMs: 0,
    size: 0
  }
  useEditorStore.getState().addTab(tab)
  saveSession()
}

export interface OpenPathOptions {
  encoding?: EncodingId
  reveal?: RevealTarget
  silent?: boolean
}

let openPathQueue: Promise<void> = Promise.resolve()

export function openPath(filePath: string, options: OpenPathOptions = {}): Promise<boolean> {
  const result = openPathQueue.then(() => openPathNow(filePath, options))
  openPathQueue = result.then(
    () => undefined,
    () => undefined
  )
  return result
}

async function openPathNow(filePath: string, options: OpenPathOptions): Promise<boolean> {
  const store = useEditorStore.getState()
  const settings = store.settings
  if (!settings) return false

  const existing = store.tabs.find((tab) => tab.filePath && samePath(tab.filePath, filePath))
  if (existing) {
    store.setActive(existing.id)
    if (options.reveal) {
      setPendingReveal(existing.id, options.reveal)
      setTimeout(() => consumePendingReveal(existing.id), 0)
    }
    return true
  }

  try {
    const stat = await window.api.statFile(filePath)
    if (!stat.isFile) {
      if (!options.silent) await showError('无法打开', new Error('所选路径不是文件'))
      return false
    }

    const sizeMB = stat.size / MB
    let previewBytes: number | undefined
    let readOnly = false
    let largeMode = false
    let disableHighlighting = false

    if (sizeMB > settings.largeFilePreviewMB) {
      if (!options.silent) {
        const choice = await window.api.showMessage({
          type: 'warning',
          title: '大文件',
          message: `文件过大（${formatSize(stat.size)}）`,
          detail: 'OpenNote 将只读预览文件的前 10 MB 内容，且不会语法高亮。',
          buttons: ['只读预览', '取消'],
          defaultId: 0,
          cancelId: 1
        })
        if (choice !== 0) return false
      }
      previewBytes = PREVIEW_BYTES
      readOnly = true
      largeMode = true
      disableHighlighting = true
    } else if (sizeMB > settings.largeFileReadonlyMB) {
      if (!options.silent) {
        const choice = await window.api.showMessage({
          type: 'warning',
          title: '大文件',
          message: `文件较大（${formatSize(stat.size)}）`,
          detail: '将以只读模式打开，关闭语法高亮与代码折叠，避免界面卡顿。',
          buttons: ['只读打开', '取消'],
          defaultId: 0,
          cancelId: 1
        })
        if (choice !== 0) return false
      }
      readOnly = true
      largeMode = true
      disableHighlighting = true
    } else if (sizeMB > settings.largeFileWarnMB) {
      if (!options.silent) {
        const choice = await window.api.showMessage({
          type: 'question',
          title: '大文件',
          message: `文件较大（${formatSize(stat.size)}）`,
          detail: '打开后编辑与搜索可能会变慢，建议关闭自动换行。',
          buttons: ['继续打开', '取消'],
          defaultId: 0,
          cancelId: 1
        })
        if (choice !== 0) return false
      }
      largeMode = true
    }

    const encodingOverride = options.encoding ?? (settings.autoDetectEncoding ? undefined : settings.defaultEncoding)
    const result = await window.api.readFile(filePath, {
      previewBytes,
      encoding: encodingOverride
    })

    if (result.meta.isBinary) {
      if (options.silent) return false
      const choice = await window.api.showMessage({
        type: 'warning',
        title: '可能是二进制文件',
        message: '该文件看起来不是纯文本文件。',
        detail: '以文本方式打开可能显示乱码，是否继续？',
        buttons: ['以文本打开', '取消'],
        defaultId: 1,
        cancelId: 1
      })
      if (choice !== 0) return false
    }

    if (result.meta.truncated) {
      readOnly = true
      largeMode = true
      disableHighlighting = true
    }

    const languageId = detectLanguageId(basename(filePath))
    const tabId = newId()
    const tab: TabInfo = {
      id: tabId,
      filePath,
      fileName: basename(filePath),
      encoding: result.meta.encoding,
      hasBOM: result.meta.hasBOM,
      eol: result.meta.eol,
      mixedEol: result.meta.mixedEol,
      languageId,
      dirty: false,
      readOnly,
      largeMode,
      mtimeMs: result.meta.mtimeMs,
      size: result.meta.size,
      truncated: result.meta.truncated
    }

    const state = createEditorState(result.text, {
      languageId: disableHighlighting ? 'plaintext' : languageId,
      readOnly,
      settings
    })
    setEditorState(tabId, state)
    useEditorStore.getState().addTab(tab)

    if (options.reveal) setPendingReveal(tabId, options.reveal)
    saveSession()

    void window.api
      .addRecentFile(filePath)
      .then((next) => useEditorStore.getState().setSettings(next))
      .catch(() => undefined)

    return true
  } catch (error) {
    if (!options.silent) await showError('打开文件失败', error)
    return false
  }
}

export async function openFileDialog(): Promise<void> {
  try {
    const files = await window.api.openFileDialog()
    for (const file of files) {
      await openPath(file)
    }
  } catch (error) {
    await showError('打开文件失败', error)
  }
}

export async function saveTab(tabId: string, saveAs = false): Promise<boolean> {
  const store = useEditorStore.getState()
  const tab = store.tabs.find((item) => item.id === tabId)
  const state = getEditorState(tabId)
  if (!tab || !state) return false

  if (tab.readOnly || tab.truncated) {
    await window.api.showMessage({
      type: 'warning',
      title: '只读模式',
      message: '当前文档以只读模式打开，不能保存。',
      detail: '大文件预览或只读模式下，请使用其他工具编辑该文件。',
      buttons: ['确定']
    })
    return false
  }

  let target = tab.filePath
  if (!target || saveAs) {
    target = await window.api.saveAsDialog(tab.filePath ?? tab.fileName)
    if (!target) return false
  }

  const text = state.doc.toString()
  const options = { encoding: tab.encoding, hasBOM: tab.hasBOM, eol: tab.eol }

  try {
    const check = await window.api.checkEncoding(text, options)
    if (check.lossy) {
      const choice = await window.api.showMessage({
        type: 'warning',
        title: '编码转换警告',
        message: `部分字符无法用 ${encodingLabel(tab.encoding)} 表示。`,
        detail: '继续保存会把这些字符替换为 ?，可能造成内容损坏。是否继续？',
        buttons: ['继续保存', '取消'],
        defaultId: 1,
        cancelId: 1
      })
      if (choice !== 0) return false
    }

    const result = await window.api.saveFile(target, text, options)
    const savedPath = target as string
    const nextLanguage = detectLanguageId(basename(savedPath))

    useEditorStore.getState().updateTab(tabId, {
      filePath: savedPath,
      fileName: basename(savedPath),
      dirty: false,
      mtimeMs: result.mtimeMs,
      size: result.size,
      truncated: undefined
    })

    if (!tab.largeMode && nextLanguage !== tab.languageId) {
      applyLanguage(tabId, nextLanguage)
    }

    saveSession()

    void window.api
      .addRecentFile(savedPath)
      .then((next) => useEditorStore.getState().setSettings(next))
      .catch(() => undefined)

    return true
  } catch (error) {
    await showError('保存文件失败', error)
    return false
  }
}

export async function saveActiveTab(saveAs = false): Promise<boolean> {
  const activeId = useEditorStore.getState().activeId
  if (!activeId) return false
  return saveTab(activeId, saveAs)
}

function removeTabNow(tabId: string): void {
  deleteEditorState(tabId)
  useEditorStore.getState().removeTab(tabId)
  saveSession()
}

async function confirmDirtyTab(tab: TabInfo): Promise<boolean> {
  if (!tab.dirty) return true

  const choice = await window.api.showMessage({
    type: 'question',
    title: '未保存的更改',
    message: `是否保存对“${tab.fileName}”的更改？`,
    detail: '如果不保存，所做的修改将会丢失。',
    buttons: ['保存', '不保存', '取消'],
    defaultId: 0,
    cancelId: 2
  })
  if (choice === 2) return false
  if (choice === 0) return saveTab(tab.id)
  return true
}

export async function closeTab(tabId: string): Promise<boolean> {
  const store = useEditorStore.getState()
  const tab = store.tabs.find((item) => item.id === tabId)
  if (!tab) return true

  if (!(await confirmDirtyTab(tab))) return false

  removeTabNow(tabId)
  return true
}

export async function closeOtherTabs(tabId: string): Promise<void> {
  const tabs = useEditorStore.getState().tabs.filter((tab) => tab.id !== tabId)
  for (const tab of tabs) {
    if (!(await closeTab(tab.id))) return
  }
}

export async function closeAllTabs(): Promise<void> {
  const tabs = [...useEditorStore.getState().tabs]
  for (const tab of tabs) {
    if (!(await closeTab(tab.id))) return
  }
}

let closingForExit = false

export async function handleRequestClose(): Promise<void> {
  if (closingForExit) return
  closingForExit = true
  try {
    const tabs = [...useEditorStore.getState().tabs]

    // Resolve unsaved changes first, so a "Save As" path is included in the
    // session snapshot below.
    for (const tab of tabs) {
      if (!(await confirmDirtyTab(tab))) return
    }

    await freezeSession()
    for (const tab of tabs) deleteEditorState(tab.id)
    useEditorStore.setState({ tabs: [], activeId: null })
    await window.api.confirmClose()
  } finally {
    closingForExit = false
  }
}

export async function reopenWithEncoding(tabId: string, encoding: EncodingId): Promise<void> {
  const store = useEditorStore.getState()
  const tab = store.tabs.find((item) => item.id === tabId)
  const settings = store.settings
  if (!tab || !settings) return

  if (!tab.filePath) {
    convertEncoding(tabId, encoding)
    return
  }

  if (tab.dirty) {
    const choice = await window.api.showMessage({
      type: 'warning',
      title: '重新打开',
      message: '文档有未保存的修改。',
      detail: '以新编码重新打开会丢弃这些修改，是否继续？',
      buttons: ['放弃修改并重新打开', '取消'],
      defaultId: 1,
      cancelId: 1
    })
    if (choice !== 0) return
  }

  try {
    const stat = await window.api.statFile(tab.filePath)
    const previewBytes = tab.truncated ? Math.min(stat.size, PREVIEW_BYTES) : undefined
    const result = await window.api.readFile(tab.filePath, {
      encoding,
      previewBytes
    })

    const state = createEditorState(result.text, {
      languageId: tab.largeMode ? 'plaintext' : tab.languageId,
      readOnly: tab.readOnly,
      settings
    })
    setEditorState(tabId, state)

    if (useEditorStore.getState().activeId === tabId) {
      getCurrentView()?.setState(state)
    }
    emitDocumentChanged(tabId)

    useEditorStore.getState().updateTab(tabId, {
      encoding: result.meta.encoding,
      hasBOM: result.meta.hasBOM,
      eol: result.meta.eol,
      mixedEol: result.meta.mixedEol,
      dirty: false,
      mtimeMs: result.meta.mtimeMs,
      size: result.meta.size,
      truncated: result.meta.truncated
    })
    saveSession()
  } catch (error) {
    await showError('重新打开失败', error)
  }
}

export function convertEncoding(tabId: string, encoding: EncodingId): void {
  const store = useEditorStore.getState()
  const tab = store.tabs.find((item) => item.id === tabId)
  if (!tab) return

  const hasBOM = encoding === 'utf-8-bom' || (defaultBOMForEncoding(encoding) && encoding !== 'utf-8')
  if (tab.encoding === encoding && tab.hasBOM === hasBOM) return

  store.updateTab(tabId, { encoding, hasBOM, dirty: true })
  saveSession()
}

export function toggleUtf8BOM(tabId: string): void {
  const store = useEditorStore.getState()
  const tab = store.tabs.find((item) => item.id === tabId)
  if (!tab) return
  if (tab.encoding !== 'utf-8' && tab.encoding !== 'utf-8-bom') return

  const enable = !tab.hasBOM
  store.updateTab(tabId, {
    encoding: enable ? 'utf-8-bom' : 'utf-8',
    hasBOM: enable,
    dirty: true
  })
  saveSession()
}

export function setEol(tabId: string, eol: EolId): void {
  const store = useEditorStore.getState()
  const tab = store.tabs.find((item) => item.id === tabId)
  if (!tab || tab.eol === eol) return
  const state = getEditorState(tabId)
  const hasNewlines = state ? state.doc.lines > 1 : false
  store.updateTab(tabId, { eol, dirty: hasNewlines ? true : tab.dirty })
  saveSession()
}

export function applyLanguage(tabId: string, languageId: string): void {
  const state = getEditorState(tabId)
  if (!state) return
  const next = stateWithLanguage(state, languageId)
  setEditorState(tabId, next)
  if (useEditorStore.getState().activeId === tabId) {
    const view = getCurrentView()
    view?.setState(next)
    view?.focus()
  }
  useEditorStore.getState().updateTab(tabId, { languageId })
  saveSession()
}

export function autoDetectLanguage(tabId: string): void {
  const tab = useEditorStore.getState().tabs.find((item) => item.id === tabId)
  if (!tab) return
  applyLanguage(tabId, detectLanguageId(tab.filePath ?? tab.fileName))
}

export async function reloadTabFromDisk(tabId: string, mtimeMs: number): Promise<void> {
  const store = useEditorStore.getState()
  const tab = store.tabs.find((item) => item.id === tabId)
  const settings = store.settings
  if (!tab || !tab.filePath || !settings) return

  try {
    const stat = await window.api.statFile(tab.filePath)
    const previewBytes = tab.truncated ? Math.min(stat.size, PREVIEW_BYTES) : undefined
    const result = await window.api.readFile(tab.filePath, {
      encoding: tab.encoding,
      previewBytes,
      forceText: true
    })

    const state = createEditorState(result.text, {
      languageId: tab.largeMode ? 'plaintext' : tab.languageId,
      readOnly: tab.readOnly,
      settings
    })
    setEditorState(tabId, state)
    if (useEditorStore.getState().activeId === tabId) getCurrentView()?.setState(state)
    emitDocumentChanged(tabId)

    useEditorStore.getState().updateTab(tabId, {
      dirty: false,
      mtimeMs: Math.max(mtimeMs, result.meta.mtimeMs),
      size: result.meta.size,
      eol: result.meta.eol,
      mixedEol: result.meta.mixedEol,
      truncated: result.meta.truncated
    })
    saveSession()
  } catch (error) {
    await showError('重新加载失败', error)
  }
}

export function revealSearchResult(target: RevealTarget): void {
  revealInView(target)
}

export async function openActiveInBrowser(): Promise<void> {
  const store = useEditorStore.getState()
  const tab = store.tabs.find((item) => item.id === store.activeId)
  if (!tab || tab.languageId !== 'html') return

  let target = tab.filePath
  if (!target || tab.dirty) {
    const saved = await saveTab(tab.id)
    if (!saved) return
    target = useEditorStore.getState().tabs.find((item) => item.id === tab.id)?.filePath ?? null
  }
  if (!target) return

  try {
    await window.api.openInBrowser(target)
  } catch (error) {
    await showError('无法在浏览器中打开', error)
  }
}

export async function changeSettings(patch: Partial<Settings>): Promise<Settings | null> {
  try {
    const next = await window.api.setSettings(patch)
    useEditorStore.getState().setSettings(next)
    return next
  } catch (error) {
    await showError('更新设置失败', error)
    return null
  }
}

export async function restoreWorkspace(): Promise<void> {
  const settings = currentSettings()
  if (!settings) return

  if (!settings.restoreSession) {
    createUntitledTab()
    return
  }

  const session = await loadSession()
  if (!session || session.files.length === 0) {
    createUntitledTab()
    return
  }

  for (const file of session.files) {
    await openPath(file.path, { silent: true })
  }

  const tabs = useEditorStore.getState().tabs
  if (tabs.length === 0) {
    createUntitledTab()
  } else if (session.activePath) {
    const active = tabs.find(
      (tab) => tab.filePath && samePath(tab.filePath, session.activePath as string)
    )
    if (active) useEditorStore.getState().setActive(active.id)
  }
  saveSession()
}
