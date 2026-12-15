import { Menu } from 'electron'
import type { BrowserWindow, MenuItemConstructorOptions } from 'electron'
import { basename, dirname } from 'node:path'
import type { MenuActionId, UiState } from '@shared/types'
import { MENU_ENCODINGS, encodingLabel, getEncodingInfo } from '@shared/encodings'
import { LANGUAGES } from '@shared/languages'
import { getSettings } from './settings'

let uiState: UiState = {
  hasTab: false,
  fileName: null,
  filePath: null,
  dirty: false,
  encoding: 'utf-8',
  hasBOM: false,
  eol: 'CRLF',
  languageId: 'plaintext',
  wordWrap: false,
  showLineNumbers: true,
  showFoldGutter: true,
  readOnly: false,
  previewOpen: false
}

export function setMenuUiState(win: BrowserWindow, state: UiState): void {
  uiState = state
  if (win.isDestroyed()) return
  win.setTitle(`${state.fileName ?? 'OpenNote'}${state.dirty ? ' *' : ''} - OpenNote`)
  rebuildMenu(win)
}

export function rebuildMenu(win: BrowserWindow): void {
  if (win.isDestroyed()) return
  Menu.setApplicationMenu(Menu.buildFromTemplate(buildTemplate(win)))
}

function send(win: BrowserWindow, id: MenuActionId, arg?: string): () => void {
  return () => {
    if (!win.isDestroyed()) win.webContents.send('menu:action', { id, arg })
  }
}

function buildTemplate(win: BrowserWindow): MenuItemConstructorOptions[] {
  const settings = getSettings()

  const recentSubmenu: MenuItemConstructorOptions[] = settings.recentFiles.length
    ? settings.recentFiles.map((filePath) => ({
        label: `${basename(filePath)}    ${dirname(filePath)}`,
        click: send(win, 'file:openPath', filePath)
      }))
    : [{ label: '（无最近文件）', enabled: false }]

  recentSubmenu.push(
    { type: 'separator' },
    { label: '清除最近打开记录', click: send(win, 'file:clearRecent') }
  )

  const reopenSubmenu: MenuItemConstructorOptions[] = MENU_ENCODINGS.map((encoding) => ({
    label: getEncodingInfo(encoding).label,
    click: send(win, 'encoding:reopen', encoding)
  }))

  const convertSubmenu: MenuItemConstructorOptions[] = MENU_ENCODINGS.map((encoding) => ({
    label: getEncodingInfo(encoding).label,
    type: 'radio',
    checked: isCurrentEncoding(encoding),
    click: send(win, 'encoding:convert', encoding)
  }))

  const eolSubmenu: MenuItemConstructorOptions[] = [
    { label: 'Windows (CRLF)', type: 'radio', checked: uiState.eol === 'CRLF', click: send(win, 'eol:set', 'CRLF') },
    { label: 'Unix (LF)', type: 'radio', checked: uiState.eol === 'LF', click: send(win, 'eol:set', 'LF') },
    { label: 'Mac (CR)', type: 'radio', checked: uiState.eol === 'CR', click: send(win, 'eol:set', 'CR') }
  ]

  const languageSubmenu: MenuItemConstructorOptions[] = [
    { label: '自动检测', click: send(win, 'language:auto') },
    { type: 'separator' },
    ...LANGUAGES.map((language) => ({
      label: language.label,
      type: 'radio' as const,
      checked: uiState.languageId === language.id,
      click: send(win, 'language:set', language.id)
    }))
  ]

  const currentEncoding = `${encodingLabel(uiState.encoding)}${
    uiState.hasBOM && uiState.encoding === 'utf-8' ? ' (BOM)' : ''
  }`
  const eolLabel = uiState.eol === 'CRLF' ? 'Windows (CRLF)' : uiState.eol === 'LF' ? 'Unix (LF)' : 'Mac (CR)'

  return [
    {
      label: '文件(&F)',
      submenu: [
        { label: '新建', accelerator: 'CmdOrCtrl+N', click: send(win, 'file:new') },
        { label: '打开...', accelerator: 'CmdOrCtrl+O', click: send(win, 'file:open') },
        { label: '最近打开', submenu: recentSubmenu },
        { type: 'separator' },
        { label: '保存', accelerator: 'CmdOrCtrl+S', click: send(win, 'file:save') },
        { label: '另存为...', accelerator: 'CmdOrCtrl+Shift+S', click: send(win, 'file:saveAs') },
        { type: 'separator' },
        { label: '关闭标签', accelerator: 'CmdOrCtrl+W', click: send(win, 'file:close') },
        { label: '关闭其他标签', click: send(win, 'file:closeOthers') },
        { label: '关闭全部标签', click: send(win, 'file:closeAll') },
        { type: 'separator' },
        { label: '退出', accelerator: 'Alt+F4', click: send(win, 'file:quit') }
      ]
    },
    {
      label: '编辑(&E)',
      submenu: [
        { label: '撤销', click: send(win, 'edit:undo') },
        { label: '重做', click: send(win, 'edit:redo') },
        { type: 'separator' },
        { role: 'cut', label: '剪切' },
        { role: 'copy', label: '复制' },
        { role: 'paste', label: '粘贴' },
        { label: '全选', click: send(win, 'edit:selectAll') },
        { type: 'separator' },
        { label: '复制当前行', click: send(win, 'edit:duplicateLine') },
        { label: '删除当前行', click: send(win, 'edit:deleteLine') },
        { label: '上移当前行', click: send(win, 'edit:moveLineUp') },
        { label: '下移当前行', click: send(win, 'edit:moveLineDown') }
      ]
    },
    {
      label: '搜索(&S)',
      submenu: [
        { label: '查找...', accelerator: 'CmdOrCtrl+F', click: send(win, 'search:find') },
        { label: '替换...', accelerator: 'CmdOrCtrl+H', click: send(win, 'search:replace') },
        { type: 'separator' },
        { label: '查找下一个', accelerator: 'F3', click: send(win, 'search:findNext') },
        { label: '查找上一个', accelerator: 'Shift+F3', click: send(win, 'search:findPrevious') },
        { type: 'separator' },
        { label: '转到行...', accelerator: 'CmdOrCtrl+G', click: send(win, 'search:goto') },
        { label: '在文件中查找...', accelerator: 'CmdOrCtrl+Shift+F', click: send(win, 'search:findInFiles') }
      ]
    },
    {
      label: '视图(&V)',
      submenu: [
        {
          label: '自动换行',
          type: 'checkbox',
          checked: settings.wordWrap,
          click: send(win, 'view:toggleWrap')
        },
        {
          label: '显示行号',
          type: 'checkbox',
          checked: settings.showLineNumbers,
          click: send(win, 'view:toggleLineNumbers')
        },
        {
          label: '显示代码折叠',
          type: 'checkbox',
          checked: settings.showFoldGutter,
          click: send(win, 'view:toggleFold')
        },
        { type: 'separator' },
        {
          label: uiState.languageId === 'markdown' ? 'Markdown 预览' : 'HTML 预览',
          type: 'checkbox',
          checked: uiState.previewOpen,
          enabled:
            uiState.hasTab &&
            (uiState.languageId === 'html' || uiState.languageId === 'markdown'),
          click: send(win, 'view:togglePreview')
        },
        {
          label: '在浏览器中打开',
          enabled: uiState.hasTab && uiState.languageId === 'html',
          click: send(win, 'view:openInBrowser')
        },
        { type: 'separator' },
        { label: '放大', accelerator: 'CmdOrCtrl+=', click: send(win, 'view:zoomIn') },
        { label: '缩小', accelerator: 'CmdOrCtrl+-', click: send(win, 'view:zoomOut') },
        { label: '重置缩放', accelerator: 'CmdOrCtrl+0', click: send(win, 'view:zoomReset') },
        { type: 'separator' },
        {
          label: '全屏',
          accelerator: 'F11',
          click: () => {
            if (!win.isDestroyed()) win.setFullScreen(!win.isFullScreen())
          }
        }
      ]
    },
    {
      label: '编码(&C)',
      submenu: [
        { label: `当前编码：${currentEncoding}`, enabled: false },
        { label: `当前行尾：${eolLabel}`, enabled: false },
        { type: 'separator' },
        { label: '以编码重新打开', submenu: reopenSubmenu },
        { label: '转换编码', submenu: convertSubmenu },
        {
          label: '切换 UTF-8 BOM',
          enabled: uiState.hasTab && (uiState.encoding === 'utf-8' || uiState.encoding === 'utf-8-bom'),
          click: send(win, 'encoding:toggleBOM')
        },
        { type: 'separator' },
        { label: '行尾符', submenu: eolSubmenu }
      ]
    },
    {
      label: '语言(&L)',
      submenu: languageSubmenu
    },
    {
      label: '设置(&T)',
      submenu: [
        { label: '首选项...', accelerator: 'CmdOrCtrl+,', click: send(win, 'settings:open') },
        { label: '键盘快捷键', click: send(win, 'help:shortcuts') }
      ]
    },
    {
      label: '帮助(&H)',
      submenu: [{ label: '关于 OpenNote', click: send(win, 'help:about') }]
    }
  ]
}

function isCurrentEncoding(encoding: (typeof MENU_ENCODINGS)[number]): boolean {
  if (encoding === 'utf-8-bom') {
    return uiState.encoding === 'utf-8-bom' || (uiState.encoding === 'utf-8' && uiState.hasBOM)
  }
  if (encoding === 'utf-8') {
    return uiState.encoding === 'utf-8' && !uiState.hasBOM
  }
  return uiState.encoding === encoding
}
