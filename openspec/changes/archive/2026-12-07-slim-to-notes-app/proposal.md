# Proposal：将 vscode fork 极致精简为笔记软件底座

## Why

本仓库是 vscode 的 fork，目标是做一个个人笔记软件：核心是编辑器 + Markdown 预览 + 后续自研的三个插件（Excalidraw、drawio、截图+图片编辑）。当前代码库包含调试器、终端、远程开发、Notebook、SCM/Git、AI 助手、市场对接等大量与笔记无关的功能，带来无谓的构建体积、运行内存、安全面与维护成本。本次变更从产品层面裁掉这些能力，让 fork 变成一个"带扩展运行时的纯编辑器外壳"。

## What Changes

**语言与语法高亮**
- **BREAKING**：删除 Markdown / JavaScript / TypeScript / Vue 之外的全部内置语法扩展（python、cpp、java、go、rust、csharp、php、ruby、sql、yaml、shellscript、docker、latex 等约 40 个语言包）。
- 新增内置扩展 `vue-basics`：为 `.vue` 提供 TextMate 语法高亮（模板段复用 HTML 语法、样式段复用 CSS 语法、脚本段复用 JS/TS 语法），当前内置扩展不含 Vue 语法。
- 保留 Markdown 依赖链：`markdown-basics`、`markdown-language-features`（内置预览）、`markdown-math`。
- 保留 JS/TS 语言智能（`typescript-language-features`）与 HTML/CSS/JSON 语言特性（Vue 组成部分及配置文件编辑所需）。

**产品功能面**
- **BREAKING**：移除调试器（`contrib/debug`）、终端（`contrib/terminal`、`terminalContrib`、`externalTerminal`）、任务系统（`contrib/tasks`）、测试 UI（`contrib/testing`）。
- **BREAKING**：移除源代码管理：SCM、Git/GitHub 集成、timeline、merge editor、multiDiffEditor、merge-conflict 扩展。
- **BREAKING**：移除远程开发与服务器形态：`contrib/remote`、`remoteTunnel`、`remoteCodingAgents`、`src/vs/server`、web 入口 `src/vs/code/browser`（仅桌面 Electron，见 `desktop-platform`）。
- **BREAKING**：移除 Notebook 体系：`contrib/notebook`、`replNotebook`、扩展 `ipynb`、`notebook-renderers`。
- **BREAKING**：移除 AI 助手相关：`contrib/chat`、`inlineChat`、`mcp`、`agentsVoice`、`speech`、扩展 `copilot`、`prompt-basics`。
- **BREAKING**：移除云同步与账号：`contrib/editSessions`、`userDataSync`、`authentication`、`share`、`encryption`、`microsoft-authentication`/`github-authentication`/`github` 扩展。
- **BREAKING**：移除产品运营面：更新检查（`contrib/update`）、遥测（`contrib/telemetry`、`editTelemetry`、`bracketPairColorizer2Telemetry`，product.json 关闭）、问卷/紧急提醒/新手引导（`surveys`、`emergencyAlert`、`welcomeBanner`、`welcomeGettingStarted`、`welcomeWalkthrough`、`welcomeViews`、`onboarding`、`splash`）、开发诊断（`processExplorer`、`performance`）、`issue`、`aiToolUsage`、`policyExport`、`meteredConnection`。
- 保留笔记软件所需外壳（用户已确认保留较多现有 UI）：Explorer 文件树、工作区搜索与搜索编辑器、快速打开/命令面板、多标签编辑、大纲、问题面板、输出、设置/键位/主题/代码片段、拖放与图片粘贴（`dropOrPasteInto`）、媒体预览（图片查看）、`screenshotTool`（后续截图插件的基础，保留）、本地历史（`localHistory`，无 Git 后作为笔记文件历史兜底）。

**扩展平台**
- 保留扩展运行时全链路：extension host、扩展管理视图、启用/禁用、**从 VSIX 本地安装**。
- 不连接市场：保持 `product.json` 无 `extensionsGallery` 配置（现状即如此），并清理仅服务于市场的 UI 路径（在线搜索、推荐、gallery 安装入口）。
- 三个自研插件后续以 VSIX 包形式安装（插件开发本身不在本次变更范围内）。

**构建目标**
- **BREAKING**：产品仅以 Electron 桌面应用构建（Windows/macOS/Linux 三桌面平台都保留），移除 web/server 构建入口与远程扩展（`tunnel-forwarding`、`vscode-test-resolver`）。

## Capabilities

### New Capabilities
- `supported-languages`：产品内置语法高亮与语言特性的覆盖范围（仅 Markdown/JS/TS/Vue 及其组成语法），以及超出范围语言的降级行为。
- `feature-surface`：产品对外呈现的功能清单——哪些功能存在、哪些被移除、保留外壳的边界。
- `extension-platform`：扩展运行时的能力边界（本地 VSIX 安装、无市场对接）。
- `desktop-platform`：产品运行形态约束（仅桌面 Electron、无 web/server 形态）。

### Modified Capabilities

（无——`openspec/specs/` 当前为空，全部能力以新增 delta 形式建立。）

## Impact

- **目录**：`extensions/`（删除约 70 个内置扩展、新增 1 个）、`src/vs/workbench/contrib/`（删除约 25 个 contrib）、`src/vs/server/`、`src/vs/code/browser/`、`src/vs/platform/`（随 contrib 移除的孤儿服务，以类型检查驱动清理）。
- **配置**：`product.json`（遥测、更新、市场相关字段）、`package.json`（如有 builtIn 扩展引用）、`.vscode/` 无需变更。
- **构建/CI**：涉及 web/server 的构建脚本与 pipeline 引用需要同步清理（以编译验证驱动，不追求一次删净）。
- **上游同步**：物理删除文件会使未来 merge 上游的冲突面变大；本 change 的删除清单即同步时的对照清单（风险与缓解见 design.md）。
- **明确不做**：Excalidraw / drawio / 截图+图片编辑三个插件的开发（各自独立 change）；Electron 三桌面平台的裁剪；源码依赖（node_modules）级修剪。
