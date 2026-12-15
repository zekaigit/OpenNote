import { useEffect, useState } from 'react'
import type { EncodingId, EolId, MarkdownReadingStyle, Settings } from '@shared/types'
import { MENU_ENCODINGS, getEncodingInfo } from '@shared/encodings'
import { useEditorStore } from '../store/editorStore'
import { changeSettings } from '../controller/documentController'

interface SettingsDialogProps {
  open: boolean
  onClose: () => void
}

export function SettingsDialog({ open, onClose }: SettingsDialogProps) {
  const [draft, setDraft] = useState<Settings | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    const settings = useEditorStore.getState().settings
    if (settings) {
      setDraft({
        ...settings,
        recentFiles: [...settings.recentFiles],
        findHistory: [...settings.findHistory],
        findInFilesHistory: [...settings.findInFilesHistory],
        excludeDirs: [...settings.excludeDirs]
      })
      setError('')
    }
  }, [open])

  if (!open || !draft) return null

  const update = (patch: Partial<Settings>): void => {
    setDraft((current) => (current ? { ...current, ...patch } : current))
    setError('')
  }

  const save = async (): Promise<void> => {
    if (
      !(draft.largeFileWarnMB > 0) ||
      draft.largeFileWarnMB >= draft.largeFileReadonlyMB ||
      draft.largeFileReadonlyMB >= draft.largeFilePreviewMB
    ) {
      setError('大文件阈值必须满足：警告 < 只读 < 预览')
      return
    }
    const next = await changeSettings(draft)
    if (next) onClose()
  }

  return (
    <div className="modal-overlay" onMouseDown={onClose}>
      <div className="modal settings-modal" onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-title">首选项</div>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            void save()
          }}
        >
          <div className="settings-grid">
            <div className="settings-section-title">外观</div>
            <label className="field">
              <span>主题</span>
              <select
                value={draft.theme}
                onChange={(event) => update({ theme: event.target.value as Settings['theme'] })}
              >
                <option value="light">浅色</option>
                <option value="eye-care">护眼（豆沙绿）</option>
                <option value="dark">暗黑</option>
              </select>
            </label>
            <label className="field">
              <span>字体</span>
              <input
                type="text"
                value={draft.fontFamily}
                onChange={(event) => update({ fontFamily: event.target.value })}
              />
            </label>
            <label className="field">
              <span>字号</span>
              <input
                type="number"
                min={8}
                max={40}
                value={draft.fontSize}
                onChange={(event) => update({ fontSize: Number(event.target.value) || 14 })}
              />
            </label>

            <div className="settings-section-title">编辑器</div>
            <label className="field">
              <span>制表符宽度</span>
              <input
                type="number"
                min={1}
                max={16}
                value={draft.tabSize}
                onChange={(event) => update({ tabSize: Number(event.target.value) || 4 })}
              />
            </label>
            <label className="checkbox-field">
              <input
                type="checkbox"
                checked={draft.insertSpaces}
                onChange={(event) => update({ insertSpaces: event.target.checked })}
              />
              使用空格代替制表符
            </label>
            <label className="checkbox-field">
              <input
                type="checkbox"
                checked={draft.wordWrap}
                onChange={(event) => update({ wordWrap: event.target.checked })}
              />
              自动换行
            </label>
            <label className="checkbox-field">
              <input
                type="checkbox"
                checked={draft.wrapInPreview}
                onChange={(event) => update({ wrapInPreview: event.target.checked })}
              />
              分栏预览时自动换行
            </label>
            <label className="checkbox-field">
              <input
                type="checkbox"
                checked={draft.syncScroll}
                onChange={(event) => update({ syncScroll: event.target.checked })}
              />
              Markdown 源码与预览同步滚动
            </label>
            <label className="checkbox-field">
              <input
                type="checkbox"
                checked={draft.markdownOutlineOpen}
                onChange={(event) => update({ markdownOutlineOpen: event.target.checked })}
              />
              默认打开 Markdown 大纲
            </label>
            <label className="field">
              <span>Markdown 阅读风格</span>
              <select
                value={draft.markdownReadingStyle}
                onChange={(event) =>
                  update({
                    markdownReadingStyle: event.target.value as MarkdownReadingStyle
                  })
                }
              >
                <option value="github">GitHub 技术风</option>
                <option value="book">书籍阅读风</option>
                <option value="magazine">杂志排版风</option>
              </select>
            </label>
            <label className="checkbox-field">
              <input
                type="checkbox"
                checked={draft.showLineNumbers}
                onChange={(event) => update({ showLineNumbers: event.target.checked })}
              />
              显示行号
            </label>
            <label className="checkbox-field">
              <input
                type="checkbox"
                checked={draft.showFoldGutter}
                onChange={(event) => update({ showFoldGutter: event.target.checked })}
              />
              显示代码折叠
            </label>
            <label className="checkbox-field">
              <input
                type="checkbox"
                checked={draft.highlightActiveLine}
                onChange={(event) => update({ highlightActiveLine: event.target.checked })}
              />
              高亮当前行
            </label>
            <label className="checkbox-field">
              <input
                type="checkbox"
                checked={draft.restoreSession}
                onChange={(event) => update({ restoreSession: event.target.checked })}
              />
              启动时恢复上次打开的标签
            </label>

            <div className="settings-section-title">编码与换行</div>
            <label className="checkbox-field">
              <input
                type="checkbox"
                checked={draft.autoDetectEncoding}
                onChange={(event) => update({ autoDetectEncoding: event.target.checked })}
              />
              打开文件时自动检测编码
            </label>
            <label className="field">
              <span>默认编码（新建/关闭自动检测时）</span>
              <select
                value={draft.defaultEncoding}
                onChange={(event) =>
                  update({ defaultEncoding: event.target.value as EncodingId })
                }
              >
                {MENU_ENCODINGS.map((encoding) => (
                  <option key={encoding} value={encoding}>
                    {getEncodingInfo(encoding).label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>新建文件换行符</span>
              <select
                value={draft.defaultEol}
                onChange={(event) =>
                  update({ defaultEol: event.target.value as EolId | 'auto' })
                }
              >
                <option value="auto">跟随系统（CRLF）</option>
                <option value="CRLF">Windows (CRLF)</option>
                <option value="LF">Unix (LF)</option>
                <option value="CR">Mac (CR)</option>
              </select>
            </label>

            <div className="settings-section-title">文件与搜索</div>
            <label className="field">
              <span>最近文件数量</span>
              <input
                type="number"
                min={1}
                max={50}
                value={draft.maxRecentFiles}
                onChange={(event) => update({ maxRecentFiles: Number(event.target.value) || 10 })}
              />
            </label>
            <label className="field">
              <span>大文件警告阈值（MB）</span>
              <input
                type="number"
                min={1}
                max={500}
                value={draft.largeFileWarnMB}
                onChange={(event) => update({ largeFileWarnMB: Number(event.target.value) || 10 })}
              />
            </label>
            <label className="field">
              <span>只读模式阈值（MB）</span>
              <input
                type="number"
                min={1}
                max={2000}
                value={draft.largeFileReadonlyMB}
                onChange={(event) =>
                  update({ largeFileReadonlyMB: Number(event.target.value) || 50 })
                }
              />
            </label>
            <label className="field">
              <span>只读预览阈值（MB）</span>
              <input
                type="number"
                min={1}
                max={5000}
                value={draft.largeFilePreviewMB}
                onChange={(event) =>
                  update({ largeFilePreviewMB: Number(event.target.value) || 100 })
                }
              />
            </label>
            <label className="field full-width">
              <span>搜索时排除的文件夹（逗号或换行分隔）</span>
              <textarea
                rows={3}
                value={draft.excludeDirs.join(', ')}
                onChange={(event) =>
                  update({
                    excludeDirs: event.target.value
                      .split(/[,;\n]/)
                      .map((item) => item.trim())
                      .filter(Boolean)
                  })
                }
              />
            </label>
          </div>

          {error ? <div className="form-error">{error}</div> : null}

          <div className="modal-actions">
            <button type="button" className="secondary-button" onClick={onClose}>
              取消
            </button>
            <button type="submit" className="primary-button">
              保存
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
