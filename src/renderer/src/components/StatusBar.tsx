import { encodingLabel } from '@shared/encodings'
import { languageLabel } from '@shared/languages'
import { useEditorStore } from '../store/editorStore'

export function StatusBar() {
  const tabs = useEditorStore((state) => state.tabs)
  const activeId = useEditorStore((state) => state.activeId)
  const cursor = useEditorStore((state) => state.cursor)
  const settings = useEditorStore((state) => state.settings)
  const previewOpen = useEditorStore((state) => state.previewOpen)
  const setPreviewOpen = useEditorStore((state) => state.setPreviewOpen)

  const active = tabs.find((tab) => tab.id === activeId)

  if (!active) {
    return (
      <div className="status-bar">
        <div className="status-left">
          <span className="status-item">就绪</span>
        </div>
        <div className="status-right">
          <span className="status-item">OpenNote</span>
        </div>
      </div>
    )
  }

  const bomSuffix = active.hasBOM && active.encoding !== 'utf-8-bom' ? ' BOM' : ''
  const eolLabel =
    active.eol === 'CRLF' ? 'Windows (CRLF)' : active.eol === 'LF' ? 'Unix (LF)' : 'Mac (CR)'

  return (
    <div className="status-bar">
      <div className="status-left">
        <span className="status-item status-path" title={active.filePath ?? active.fileName}>
          {active.filePath ?? active.fileName}
        </span>
        <span className="status-item" title="当前编码">
          {encodingLabel(active.encoding)}
          {bomSuffix}
        </span>
        <span
          className="status-item"
          title={active.mixedEol ? '此文件包含混合换行符，保存时将统一为所选换行符' : '当前换行符'}
        >
          {eolLabel}
          {active.mixedEol ? ' · 混合' : ''}
        </span>
        <span className="status-item">{languageLabel(active.languageId)}</span>
        {active.languageId === 'html' || active.languageId === 'markdown' ? (
          <button
            type="button"
            className={`status-button ${previewOpen ? 'active' : ''}`}
            title={previewOpen ? '关闭预览' : '打开预览'}
            onClick={() => setPreviewOpen(!previewOpen)}
          >
            {previewOpen
              ? '关闭预览'
              : active.languageId === 'markdown'
                ? 'MD 预览'
                : 'HTML 预览'}
          </button>
        ) : null}
        {active.largeMode ? (
          <span className="status-item status-warning" title="大文件模式">
            大文件
          </span>
        ) : null}
        {active.readOnly ? <span className="status-item status-warning">只读</span> : null}
      </div>
      <div className="status-right">
        <span className="status-item">
          行 {cursor.line}, 列 {cursor.column}
        </span>
        <span className="status-item">选区 {cursor.selectionLength}</span>
        <span className="status-item">长度 {cursor.length}</span>
        <span className="status-item">{settings ? `${settings.fontSize}px` : ''}</span>
      </div>
    </div>
  )
}
