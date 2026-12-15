import { basename } from '@shared/paths'
import { useEditorStore } from '../store/editorStore'
import { createUntitledTab, openFileDialog, openPath } from '../controller/documentController'

export function Welcome() {
  const settings = useEditorStore((state) => state.settings)
  const recentFiles = settings?.recentFiles ?? []

  return (
    <div className="welcome">
      <div className="welcome-card">
        <div className="welcome-logo">OpenNote</div>
        <div className="welcome-subtitle">本地优先的文本与代码编辑器 · 写作、阅读与查找</div>

        <div className="welcome-actions">
          <button type="button" className="primary-button" onClick={createUntitledTab}>
            新建文件 <span className="shortcut-hint">Ctrl+N</span>
          </button>
          <button type="button" className="secondary-button" onClick={() => void openFileDialog()}>
            打开文件 <span className="shortcut-hint">Ctrl+O</span>
          </button>
        </div>

        {recentFiles.length > 0 ? (
          <div className="welcome-recent">
            <div className="welcome-section-title">最近打开</div>
            {recentFiles.slice(0, 10).map((filePath) => (
              <button
                type="button"
                key={filePath}
                className="recent-item"
                title={filePath}
                onClick={() => void openPath(filePath)}
              >
                <span className="recent-name">{basename(filePath)}</span>
                <span className="recent-path">{filePath}</span>
              </button>
            ))}
          </div>
        ) : null}

        <div className="welcome-hint">
          支持 C/C++、Markdown、JavaScript、Python 等常见文本格式 · 自动识别编码 · 正则查找替换
        </div>
      </div>
    </div>
  )
}
