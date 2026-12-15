interface ShortcutsDialogProps {
  open: boolean
  onClose: () => void
}

const SHORTCUTS: { group: string; items: [string, string][] }[] = [
  {
    group: '文件',
    items: [
      ['新建', 'Ctrl+N'],
      ['打开', 'Ctrl+O'],
      ['保存', 'Ctrl+S'],
      ['另存为', 'Ctrl+Shift+S'],
      ['关闭标签', 'Ctrl+W'],
      ['退出', 'Alt+F4']
    ]
  },
  {
    group: '编辑',
    items: [
      ['撤销', 'Ctrl+Z'],
      ['重做', 'Ctrl+Y'],
      ['全选', 'Ctrl+A'],
      ['复制当前行', 'Ctrl+D'],
      ['删除当前行', 'Ctrl+Shift+K'],
      ['上移当前行', 'Alt+↑'],
      ['下移当前行', 'Alt+↓'],
      ['多光标', 'Alt+点击']
    ]
  },
  {
    group: '搜索',
    items: [
      ['查找', 'Ctrl+F'],
      ['替换', 'Ctrl+H'],
      ['查找下一个', 'F3'],
      ['查找上一个', 'Shift+F3'],
      ['转到行', 'Ctrl+G'],
      ['在文件中查找', 'Ctrl+Shift+F']
    ]
  },
  {
    group: '视图',
    items: [
      ['放大', 'Ctrl++'],
      ['缩小', 'Ctrl+-'],
      ['重置缩放', 'Ctrl+0'],
      ['缩放（鼠标）', 'Ctrl+滚轮'],
      ['全屏', 'F11'],
      ['首选项', 'Ctrl+,']
    ]
  }
]

export function ShortcutsDialog({ open, onClose }: ShortcutsDialogProps) {
  if (!open) return null

  return (
    <div className="modal-overlay" onMouseDown={onClose}>
      <div className="modal shortcuts-modal" onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-title">键盘快捷键</div>
        <div className="shortcuts-grid">
          {SHORTCUTS.map((section) => (
            <div className="shortcut-section" key={section.group}>
              <div className="settings-section-title">{section.group}</div>
              {section.items.map(([label, shortcut]) => (
                <div className="shortcut-row" key={label}>
                  <span>{label}</span>
                  <kbd>{shortcut}</kbd>
                </div>
              ))}
            </div>
          ))}
        </div>
        <div className="modal-actions">
          <button type="button" className="primary-button" onClick={onClose}>
            关闭
          </button>
        </div>
      </div>
    </div>
  )
}
