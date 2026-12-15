# OpenNote

![OpenNote](resources/icon.png)

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Windows CI](../../actions/workflows/ci.yml/badge.svg)](../../actions/workflows/ci.yml)

OpenNote 是一款面向 Windows 的本地优先文本与代码编辑器，基于 Electron、React 和 CodeMirror 6 构建。它聚焦日常写作、代码编辑与阅读体验，将多标签编辑、语法高亮、Markdown/HTML 预览、多编码处理、正则查找替换和会话恢复整合到一个统一的桌面界面中。

所有文件都在本地处理，无需账号、云同步或在线服务。

[**下载最新版 Windows x64 安装包**](../../releases/latest)

## 特性概览

- **本地优先**：直接编辑磁盘文件，支持最近文件、拖拽打开、会话恢复、外部修改提示和单实例文件转发。
- **多标签编辑**：新建、打开、关闭、未保存提示、标签状态保存及独立的撤销历史。
- **Markdown 写作与阅读**：打开 Markdown 时默认显示分栏预览和大纲，大纲可一键切换并持久保留状态；支持 GFM 表格、任务列表、删除线、自动链接、脚注、代码高亮、大纲导航和相对路径图片。
- **同步滚动**：源码与预览按标题、段落、列表、表格和代码块双向对齐，可随时关闭。
- **三套阅读风格**：GitHub 技术风、书籍阅读风和杂志排版风，分别适配技术文档、长文阅读和专栏排版。
- **Markdown 编辑工具**：提供格式工具栏、快捷键、选区右键菜单、代码围栏高亮，以及剪贴板图片保存到 `assets/` 后自动插入。
- **HTML 预览**：支持 HTML/XHTML 语法高亮、标签自动闭合、安全实时预览和在默认浏览器中打开。
- **高效查找**：支持当前文档查找替换、正则、全字匹配、全部匹配高亮、查找结果面板以及跨文件搜索。
- **多编码与换行处理**：自动检测 UTF-8、UTF-16、UTF-32、GBK/GB18030、Big5、Shift-JIS、EUC-KR 等编码，并支持 CRLF/LF/CR 转换与有损编码警告。
- **可靠保存**：采用原子写入，识别二进制文件，处理外部修改，并对大文件分级降级，减少误操作和卡顿。
- **统一外观**：提供浅色、护眼和暗黑三套主题，编辑器、预览、原生窗口和菜单保持配色一致。

## 支持的语言

| 语言或格式 | 常见扩展名 |
|---|---|
| 纯文本 | `.txt`、`.text`、`.log`、`.csv`、`.tsv` |
| C / C++ | `.c`、`.h`、`.cpp`、`.cc`、`.cxx`、`.hpp`、`.hxx`、`.hh`、`.ino` |
| Markdown | `.md`、`.markdown`、`.mdown`、`.mkd` |
| JavaScript | `.js`、`.jsx`、`.mjs`、`.cjs` |
| TypeScript | `.ts`、`.tsx`、`.mts`、`.cts` |
| Python | `.py`、`.pyw`、`.pyi` |
| Shell | `.sh`、`.bash`、`.zsh`、`.ksh` |
| HTML | `.html`、`.htm`、`.xhtml`、`.vue`、`.svelte` |
| CSS | `.css`、`.scss`、`.less` |
| JSON | `.json`、`.jsonc`、`.json5`、`.map` |
| XML | `.xml`、`.svg`、`.plist`、`.xsl`、`.xsd` |
| YAML | `.yml`、`.yaml` |
| Java / SQL | `.java`、`.sql` |
| INI / Properties | `.ini`、`.conf`、`.cfg`、`.properties`、`.env`、`.editorconfig` |

文件名 `Makefile`、`Dockerfile`、`LICENSE`、`README` 也会被识别为纯文本。

## 下载与安装

在 [GitHub Releases](../../releases/latest) 页面下载最新版 Windows 安装包：

```text
OpenNote-<version>-x64.exe
```

安装包作为 Release 附件发布，不放在 Git 源码目录中。

系统要求：64 位 Windows 10 或 Windows 11。应用已包含 Electron 运行环境，不需要额外安装 Node.js、.NET 或 WebView2。

当前安装包以系统级方式安装，会请求管理员权限，并注册以下文件关联：

- Markdown：`.md`、`.markdown`、`.mdown`、`.mkd`
- 文本与日志：`.txt`、`.log`
- C/C++：`.c`、`.h`、`.cpp`、`.cc`、`.cxx`、`.hpp`、`.hxx`、`.hh`、`.ino`
- Shell：`.sh`、`.bash`、`.zsh`、`.ksh`
- Python：`.py`、`.pyw`、`.pyi`

Windows 可能仍会要求确认默认应用。如果已为某类文件设置过默认程序，可在“设置 → 应用 → 默认应用 → 按文件类型选择默认应用”中选择 OpenNote。

当前安装包未进行代码签名，首次运行时 Windows SmartScreen 可能显示“未知发布者”提示。

用户设置和会话保存在 `%APPDATA%\OpenNote\`：

- `settings.json`：主题、字体、文件阈值、最近文件和搜索历史。
- `session.json`：上次打开的标签与活动文件。

## 常用快捷键

| 功能 | 快捷键 |
|---|---|
| 新建 / 打开 / 保存 / 另存为 | `Ctrl+N` / `Ctrl+O` / `Ctrl+S` / `Ctrl+Shift+S` |
| 关闭标签 | `Ctrl+W` |
| 撤销 / 重做 | `Ctrl+Z` / `Ctrl+Y` |
| 粗体 / 斜体 | `Ctrl+B` / `Ctrl+I` |
| 删除线 / 行内代码 | `Ctrl+Shift+X` / `Ctrl+E` |
| 插入链接 | `Ctrl+K` |
| 复制当前行 | `Ctrl+D` |
| 删除当前行 | `Ctrl+Shift+K` |
| 上移 / 下移当前行 | `Alt+↑` / `Alt+↓` |
| 查找 / 替换 | `Ctrl+F` / `Ctrl+H` |
| 查找下一个 / 上一个 | `F3` / `Shift+F3` |
| 在文件中查找 | `Ctrl+Shift+F` |
| 转到行 | `Ctrl+G` |
| 放大 / 缩小 / 重置缩放 | `Ctrl++` / `Ctrl+-` / `Ctrl+0` |
| 全屏 | `F11` |
| 首选项 | `Ctrl+,` |

## 从源码运行

环境要求：Node.js 20.19 或更高版本。

```bash
npm install
npm run dev
```

如果 Electron 下载缓慢，可以在安装前设置镜像：

```powershell
$env:ELECTRON_MIRROR="https://npmmirror.com/mirrors/electron/"; npm install
```

常用开发命令：

```bash
npm run build          # 构建应用到 out/
npm run start          # 运行构建产物
npm run typecheck      # TypeScript 类型检查
npm test               # 运行 Vitest 单元测试
npm run test:e2e       # 构建后运行 Playwright E2E
npm run clean:release  # 清理 release/
npm run dist           # 清理并生成 Windows NSIS 安装包
npm run dist:dir       # 清理并生成未压缩目录 release/win-unpacked/
```

## 项目结构

```text
src/
  main/                 Electron 主进程、窗口、菜单、文件 I/O、编码、搜索 Worker 与文件监听
    ipc/                IPC 处理器
    fileArguments.ts    命令行文件路径解析
    search-worker.ts    跨文件搜索 Worker
  preload/              contextBridge 窄接口
  shared/               跨进程共享类型、语言和编码元数据
  renderer/src/         React 界面、Zustand 状态、CodeMirror 6 编辑器和预览渲染
tests/
  unit/                 Vitest 单元测试
  e2e/                  Playwright Electron 端到端测试
resources/              应用图标和打包资源
scripts/                发布产物清理等维护脚本
```

## 安全与隐私

- OpenNote 在本地处理文件，没有账号、遥测或云同步。
- Electron 安全配置保持 `contextIsolation: true`、`nodeIntegration: false` 和 `sandbox: true`。
- 文件系统操作集中在主进程，渲染层只能通过 preload 暴露的 `window.api` 调用受限 IPC。
- HTML 和 Markdown 预览通过 sandboxed iframe 和 CSP 阻止脚本执行与外部网络资源，仅允许相对路径本地资源。
- 外部链接只有在用户主动点击时才交给系统默认浏览器打开。

## 测试与质量

GitHub Actions 会在推送到 `main`、提交 Pull Request 或手动触发时运行 Windows CI，依次执行类型检查、Vitest 单元测试和 Playwright Electron E2E 测试。

推送 `v*` 标签会触发 Windows Release 工作流，重新执行完整检查、构建安装包和 `SHA256SUMS.txt`，并创建待确认的 GitHub Draft Release。

```bash
npm run typecheck
npm test
npm run test:e2e
```

测试覆盖编码检测与转换、换行符、语言识别、文件读写、搜索匹配、会话恢复、大文件模式、预览安全、Markdown 渲染与同步滚动、主题与阅读风格、快捷键、图片粘贴和文件关联转发等核心流程。

## 已知限制

- 基于 Electron，安装体积和内存占用高于纯原生桌面程序。
- 不建议使用当前版本完整编辑超过约 100 MB 的文件。
- 正则表达式使用 JavaScript `RegExp` 语法，暂未提供 `\n`、`\t`、`\xhh` 扩展转义模式。
- 当前版本不包含插件系统、宏录制、文件对比、FTP、打印、分屏和自定义文件关联配置。
- 保存时无法无损保留混合换行符或混合编码，内容会统一为当前选择。
- HTML 和 Markdown 预览不会加载脚本或远程资源；Markdown 暂不支持数学公式和 Mermaid。
- 安装包尚未签名，面向公开分发时需要用户确认 SmartScreen 提示。

## 路线图

- Markdown 所见即所得编辑体验。
- 书签、自动保存和崩溃恢复。
- 宏录制回放、分屏与文件对比。
- 自定义语言、主题和插件 API。

## 参与贡献

欢迎提交 Issue 和 Pull Request：

1. Fork 仓库并从 `main` 创建功能分支。
2. 保持改动聚焦，并为行为变更添加单元测试或 E2E 测试。
3. 提交前运行 `npm run typecheck`、`npm test`，涉及 Electron 交互时运行 `npm run test:e2e`。
4. 提交信息使用 `feat:`、`fix:`、`docs:`、`chore:` 等 Conventional Commit 前缀。
5. 用户可见改动请同步更新 `CHANGELOG.md`。

更多协作约定见 [AGENTS.md](AGENTS.md)。

团队版本发布和正式安装包审核请遵循 [RELEASING.md](RELEASING.md)。

## License

本项目基于 [MIT License](LICENSE) 开源。安装包中随附的第三方组件许可见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
