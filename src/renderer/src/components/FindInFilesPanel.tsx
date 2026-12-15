import { useMemo } from 'react'
import type { SearchMatch } from '@shared/types'
import { useSearchStore } from '../store/searchStore'
import { cancelFindInFiles, openSearchResult } from '../controller/searchController'

const MAX_RENDERED_RESULTS = 3000

function displayPath(filePath: string, directory: string): string {
  const normalizedFile = filePath.replace(/\\/g, '/')
  const normalizedDir = directory.replace(/\\/g, '/').replace(/\/$/, '')
  if (normalizedDir && normalizedFile.toLowerCase().startsWith(normalizedDir.toLowerCase() + '/')) {
    return normalizedFile.slice(normalizedDir.length + 1)
  }
  return normalizedFile
}

export function FindInFilesPanel() {
  const panelOpen = useSearchStore((state) => state.panelOpen)
  const running = useSearchStore((state) => state.running)
  const results = useSearchStore((state) => state.results)
  const filesScanned = useSearchStore((state) => state.filesScanned)
  const totalMatches = useSearchStore((state) => state.totalMatches)
  const truncated = useSearchStore((state) => state.truncated)
  const cancelled = useSearchStore((state) => state.cancelled)
  const error = useSearchStore((state) => state.error)
  const lastQuery = useSearchStore((state) => state.lastQuery)
  const directory = useSearchStore((state) => state.fileOptions.directory)
  const setPanelOpen = useSearchStore((state) => state.setPanelOpen)
  const clearResults = useSearchStore((state) => state.clearResults)

  const visibleResults = results.slice(0, MAX_RENDERED_RESULTS)
  const groups = useMemo(() => {
    const map = new Map<string, SearchMatch[]>()
    for (const match of visibleResults) {
      const list = map.get(match.file)
      if (list) list.push(match)
      else map.set(match.file, [match])
    }
    return [...map.entries()]
  }, [visibleResults])

  if (!panelOpen) return null

  return (
    <section className="results-panel">
      <header className="results-header">
        <div className="results-title">
          <span>查找结果</span>
          {lastQuery ? <code>{lastQuery}</code> : null}
          <span className="results-summary">
            {running
              ? `搜索中… 已扫描 ${filesScanned} 个文件，找到 ${totalMatches} 处`
              : `${totalMatches}${truncated ? '+' : ''} 处匹配 · 扫描 ${filesScanned} 个文件${
                  cancelled ? ' · 已停止' : ''
                }`}
          </span>
        </div>
        <div className="results-actions">
          {running ? (
            <button type="button" className="secondary-button" onClick={() => void cancelFindInFiles()}>
              停止
            </button>
          ) : null}
          <button type="button" className="secondary-button" onClick={clearResults}>
            清空
          </button>
          <button type="button" className="icon-button" title="关闭" onClick={() => setPanelOpen(false)}>
            ×
          </button>
        </div>
      </header>

      <div className="results-body">
        {error ? <div className="form-error results-error">{error}</div> : null}
        {!error && !running && groups.length === 0 ? (
          <div className="results-empty">没有找到匹配项</div>
        ) : null}

        {groups.map(([file, matches]) => (
          <div className="result-group" key={file}>
            <div className="result-file" title={file}>
              {displayPath(file, directory)}
              <span className="result-count">{matches.length}</span>
            </div>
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
                  key={`${match.line}-${match.column}-${index}`}
                  onClick={() => void openSearchResult(match)}
                  title={`${file}:${match.line}:${match.column}`}
                >
                  <span className="result-loc">
                    {match.line}:{match.column}
                  </span>
                  <span className="result-text">
                    {before}
                    <mark>{hit}</mark>
                    {after}
                  </span>
                </button>
              )
            })}
          </div>
        ))}

        {results.length > MAX_RENDERED_RESULTS ? (
          <div className="results-empty">
            结果过多，仅显示前 {MAX_RENDERED_RESULTS} 条（共 {results.length} 条）
          </div>
        ) : null}
      </div>
    </section>
  )
}
