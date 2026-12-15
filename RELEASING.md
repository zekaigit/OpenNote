# OpenNote 发布流程

本文档用于规范 OpenNote 的版本发布、Windows 安装包构建、GitHub Release 审核和异常处理。正式安装包必须由 GitHub Actions 在干净 Windows 环境中构建，不应使用个人电脑作为最终发布来源。

## 1. 职责分工

| 角色 | 职责 |
|---|---|
| 开发人员 | 在功能分支开发，提交 Pull Request，并确保 Windows CI 通过 |
| 发布负责人 | 更新版本和 CHANGELOG、创建标签、审核 Draft Release、完成发布 |
| 验收人员 | 在干净的 Windows 10/11 x64 环境安装并检查发布包 |

## 2. 日常开发与合并

从最新 `main` 创建分支：

```powershell
git switch main
git pull --ff-only
git switch -c feat/short-description
```

克隆项目并安装依赖：

```powershell
git clone https://github.com/zekaigit/OpenNote.git
cd OpenNote
npm ci
npm run dev
```

本地验证命令：

```powershell
npm run typecheck
npm test
npm run test:e2e
```

提交并创建 Pull Request：

```powershell
git add <修改文件>
git commit -m "feat: describe the change"
git push -u origin feat/short-description
```

所有 Pull Request 必须通过 `Windows CI`：

- 安装官方 npm 源依赖
- 校验第三方许可证清单
- TypeScript 类型检查
- Vitest 单元测试
- Playwright Electron E2E

`main` 分支应启用保护规则，要求 PR 审核和 CI 通过后才能合并。

## 3. 准备版本

版本号遵循语义化版本 `MAJOR.MINOR.PATCH`：

- 问题修复：`0.6.2 → 0.6.3`
- 新功能：`0.6.3 → 0.7.0`
- 不兼容变化：`0.7.0 → 1.0.0`

创建发布分支并更新版本：

```powershell
git switch main
git pull --ff-only
git switch -c chore/release-v0.6.3
npm version patch --no-git-tag-version
```

检查并更新以下内容：

- `package.json` 和 `package-lock.json` 中的版本号
- `src/renderer/src/components/AboutDialog.tsx` 中的版本回退值
- `CHANGELOG.md`：增加新版本标题、日期和变更内容
- README 或其他使用说明
- 依赖发生变化时重新生成第三方许可证清单

许可证校验：

```powershell
npm ci
npm run notices
git diff -- THIRD_PARTY_NOTICES.md
```

本地可选预检：

```powershell
$env:GITHUB_REF_NAME = "v0.6.3"
npm run verify-version
npm run dist
```

本地 `npm run dist` 仅用于预检，正式发布仍以 GitHub Actions 生成的安装包为准。

提交发布准备改动：

```powershell
git add package.json package-lock.json CHANGELOG.md src README.md THIRD_PARTY_NOTICES.md
git commit -m "chore(release): prepare v0.6.3"
```

通过 Pull Request 将该提交合并到 `main`，等待 `Windows CI` 通过。

## 4. 创建版本标签

确认 `main` 已包含发布提交且工作区干净：

```powershell
git switch main
git pull --ff-only
git status
git tag -a v0.6.3 -m "OpenNote 0.6.3"
git push origin main
git push origin v0.6.3
```

标签必须严格等于 `v` 加 `package.json` 版本。`verify-version` 会在不一致时终止发布。

## 5. 自动发布工作流

推送 `v*` 标签后，`.github/workflows/release.yml` 会自动执行：

1. 检出标签对应代码。
2. 使用 Node.js 24 和官方 npm 源执行 `npm ci`。
3. 校验标签与 `package.json` 版本。
4. 重新生成并校验 `THIRD_PARTY_NOTICES.md`。
5. 执行类型检查、单元测试和全部 E2E。
6. 使用 `electron-builder --publish never` 构建 x64 NSIS 安装包。
7. 生成 `SHA256SUMS.txt`。
8. 使用 `GITHUB_TOKEN` 创建 GitHub Draft Release 并上传附件。

工作流不会自动公开 Release，必须由发布负责人审核 Draft 后手动发布。

## 6. 审核 Draft Release

进入 GitHub 仓库的 **Releases** 页面，检查新创建的 Draft：

- 标签是否正确，例如 `v0.6.3`
- 标题是否为 `OpenNote 0.6.3`
- Release Notes 是否与 `CHANGELOG.md` 一致
- 是否包含 `OpenNote-0.6.3-x64.exe`
- 是否包含 `SHA256SUMS.txt`
- 安装包大小是否正常，当前约为 109 MB
- `Windows Release` 工作流是否全部成功

当前安装包未进行代码签名。Release Notes 应明确提示 Windows SmartScreen 可能显示“未知发布者”。

## 7. 安装包验收

从 Draft Release 下载安装包，在干净的 Windows 10/11 x64 环境中完成以下检查：

- [ ] 安装程序可以正常启动并完成安装
- [ ] OpenNote 可以正常启动、最大化和恢复窗口状态
- [ ] 新建、打开、编辑、保存和另存为正常
- [ ] Markdown 默认显示预览，编辑后实时刷新
- [ ] HTML 和 Markdown 预览不会执行脚本或加载远程资源
- [ ] `.md`、`.txt`、`.log`、C/C++、Shell、Python 文件关联正常
- [ ] 应用已运行时再次关联打开文件，会切换到新标签
- [ ] 安装目录的 `resources/` 包含 `LICENSE` 和 `THIRD_PARTY_NOTICES.md`
- [ ] 卸载流程正常，用户设置默认保留在 `%APPDATA%\OpenNote\`

如发现阻塞问题，不要发布该 Draft。

## 8. 正式发布

验收通过后：

1. 补充重要变更、已知限制和升级说明。
2. 点击 **Publish release**。
3. 检查公开 Release 页面和附件下载链接。
4. 对外发布 Release 地址和 `SHA256SUMS.txt`。

用户下载地址格式：

```text
https://github.com/zekaigit/OpenNote/releases/tag/v0.6.3
https://github.com/zekaigit/OpenNote/releases/download/v0.6.3/OpenNote-0.6.3-x64.exe
https://github.com/zekaigit/OpenNote/releases/download/v0.6.3/SHA256SUMS.txt
```

## 9. 异常与回滚

- 标签版本不匹配：修改版本或删除并重新创建标签，不要发布错误版本。
- 工作流失败：修复问题并重新通过 CI；正式 Release 发布前可重新运行工作流。
- Draft 内容错误：修改 Draft 或重新运行 Release 工作流。
- 已发布版本存在严重问题：不要覆盖标签或替换原安装包，应发布新的补丁版本，例如 `v0.6.4`。
- 安装包存在安全风险：撤下 Release 附件、发布安全公告，并尽快发布修复版本。

## 10. 安全要求

- 不把 `out/`、`release/`、`node_modules/` 或安装包提交到 Git。
- 不在仓库、Issue 或脚本中保存个人 GitHub Token。
- 发布工作流只使用 GitHub 自动提供的短期 `GITHUB_TOKEN`。
- 限制标签创建和 Release 发布权限，仅发布负责人可以正式发布。
- 官方发布包必须来自受保护分支上的版本标签。
- 将来启用代码签名时，将证书和密码保存在 GitHub Secrets，不得提交到仓库。

## 11. 发布前检查表

- [ ] 功能和修复 PR 已审核并合并
- [ ] `Windows CI` 通过
- [ ] `package.json`、锁文件和关于界面版本一致
- [ ] `CHANGELOG.md` 已更新
- [ ] `THIRD_PARTY_NOTICES.md` 校验无差异
- [ ] 标签格式为 `vX.Y.Z`
- [ ] `Windows Release` 全部通过
- [ ] Draft 包含安装包和 `SHA256SUMS.txt`
- [ ] 干净 Windows 环境安装验收通过
- [ ] Release Notes 包含已知限制和未签名提示
- [ ] 正式发布后公开下载链接验证通过
