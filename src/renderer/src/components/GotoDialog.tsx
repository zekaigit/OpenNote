import { useEffect, useRef, useState } from 'react'
import { useEditorStore } from '../store/editorStore'
import { getEditorState } from '../editor/stateCache'
import { goToLine } from '../editor/viewRegistry'

interface GotoDialogProps {
  open: boolean
  onClose: () => void
}

export function GotoDialog({ open, onClose }: GotoDialogProps) {
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const activeId = useEditorStore((state) => state.activeId)

  useEffect(() => {
    if (!open) return
    setValue('')
    setError('')
    setTimeout(() => inputRef.current?.focus(), 0)
  }, [open])

  if (!open) return null

  const submit = (): void => {
    const lineNumber = Number.parseInt(value, 10)
    const state = activeId ? getEditorState(activeId) : undefined
    const maxLine = state?.doc.lines ?? 0
    if (!Number.isFinite(lineNumber) || lineNumber < 1 || lineNumber > maxLine) {
      setError(`请输入 1 到 ${maxLine} 之间的行号`)
      return
    }
    goToLine(lineNumber)
    onClose()
  }

  return (
    <div className="modal-overlay" onMouseDown={onClose}>
      <div className="modal small-modal" onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-title">转到行</div>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
        >
          <label className="field">
            <span>行号</span>
            <input
              ref={inputRef}
              type="number"
              min={1}
              value={value}
              onChange={(event) => {
                setValue(event.target.value)
                setError('')
              }}
              placeholder="输入行号"
            />
          </label>
          {error ? <div className="form-error">{error}</div> : null}
          <div className="modal-actions">
            <button type="button" className="secondary-button" onClick={onClose}>
              取消
            </button>
            <button type="submit" className="primary-button">
              跳转
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
