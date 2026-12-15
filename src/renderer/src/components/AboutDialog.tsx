import { useEffect, useState } from 'react'

interface AboutDialogProps {
  open: boolean
  onClose: () => void
}

export function AboutDialog({ open, onClose }: AboutDialogProps) {
  const [version, setVersion] = useState('')

  useEffect(() => {
    if (!open) return
    void window.api.getVersion().then(setVersion).catch(() => setVersion(''))
  }, [open])

  if (!open) return null

  return (
    <div className="modal-overlay" onMouseDown={onClose}>
      <div className="modal small-modal" onMouseDown={(event) => event.stopPropagation()}>
        <div className="about-logo">OpenNote</div>
        <div className="about-version">版本 {version || '0.6.2'}</div>
        <p className="about-text">
          OpenNote 是一款本地优先的文本与代码编辑器，支持多标签、语法高亮、Markdown/HTML 预览、多编码处理与高效查找。
        </p>
        <p className="about-meta">基于 Electron + CodeMirror 6 构建 · MIT License</p>
        <div className="modal-actions">
          <button type="button" className="primary-button" onClick={onClose}>
            关闭
          </button>
        </div>
      </div>
    </div>
  )
}
