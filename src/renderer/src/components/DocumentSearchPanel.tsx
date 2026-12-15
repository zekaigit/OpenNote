import { useEffect } from 'react'
import { useDocumentSearchStore } from '../store/documentSearchStore'
import { onDocumentChanged } from '../editor/docEvents'
import { revealInView } from '../editor/viewRegistry'
import { findAllCurrentDoc } from '../controller/searchActions'

export function DocumentSearchPanel() {
  const open = useDocumentSearchStore((state) => state.open)
  const query = useDocumentSearchStore((state) => state.query)
  const fileName = useDocumentSearchStore((state) => state.fileName)
  const matches = useDocumentSearchStore((state) => state.matches)
  const truncated = useDocumentSearchStore((state) => state.truncated)
  const stale = useDocumentSearchStore((state) => state.stale)
  const close = useDocumentSearchStore((state) => state.close)

  useEffect(() => {
    if (!open) return
    return onDocumentChanged((tabId) => {
      const store = useDocumentSearchStore.getState()
      if (store.open && store.tabId === tabId) store.markStale()
    })
  }, [open])

  if (!open) return null

  return (
    <section className="results-panel doc-results-panel">
      <header className="results-header">
        <div className="results-title">
          <span>当前文档查找结果</span>
          <code>{query}</code>
          <span className="results-summary">
            {matches.length}
            {truncated ? '+' : ''} 处 · {fileName}
            {stale ? <span className="results-stale"> · 结果可能已过期</span> : null}
          </span>
        </div>
        <div className="results-actions">
          <button type="button" className="secondary-button" onClick={() => findAllCurrentDoc()}>
            重新查找
          </button>
          <button type="button" className="icon-button" title="关闭" onClick={close}>
            ×
          </button>
        </div>
      </header>

      <div className="results-body">
        {matches.length === 0 ? <div className="results-empty">没有找到匹配项</div> : null}
        {matches.map((match, index) => {
          const before = match.lineText.slice(0, match.matchStart)
          const hit = match.lineText.slice(
            match.matchStart,
            match.matchStart + match.matchLength
          )
          const after = match.lineText.slice(match.matchStart + match.matchLength)
          return (
            <button
              type="button"
              className="result-row"
              key={`${match.from}-${index}`}
              title={`行 ${match.line}, 列 ${match.column}`}
              onClick={() =>
                revealInView({
                  line: match.line,
                  column: match.column,
                  length: match.matchLength
                })
              }
            >
              <span className="result-loc">行 {match.line}</span>
              <span className="result-text">
                {before}
                <mark>{hit}</mark>
                {after}
              </span>
            </button>
          )
        })}
        {truncated ? (
          <div className="results-empty">
            结果过多，仅显示前 {matches.length} 条；可缩小查找范围后重试
          </div>
        ) : null}
      </div>
    </section>
  )
}
