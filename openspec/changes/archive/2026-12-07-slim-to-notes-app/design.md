# Design

## Context

代码库为 Code-OSS（vscode 上游 fork）现状要点：

- 分层架构 `base → platform → editor → workbench`；Electron 渲染进程直接复用 `browser` 层源码，因此"仅桌面"绝不等于删除 browser 层。
- workbench 功能以 contrib 目录组织，注册点集中在 `src/vs/workbench/workbench.common.ts`、`workbench.desktop.main.ts`（及 web 主文件 `workbench.web.main.ts`）；`product.json` 当前已无 `extensionsGallery` 配置（无市场对接），遥测/更新字段也未显式开启。
- `src/vs/server`、`src/vs/code/browser`（web 入口）存在，可裁剪；web 构建目标与上游命名有差异，以实际构建脚本引用为准。
- 用户已确认的四项边界：仅桌面；扩展运行时 + 本地 VSIX（去市场）；工作台保留较多现有 UI；保留内置 Markdown 预览。

## Goals / Non-Goals

**Goals:**

- 建立可执行的删除顺序与验证门禁，使精简过程始终处于"可编译、可运行"状态。
- 明确 web/server 裁剪与 browser 层保留的精确边界。
- 为 Vue 提供与内置语法一致的实现方案（新增 `vue-basics` 扩展）。
- 为高风险模块（AI/chat、extensions gallery 内部）定义移除深度与回退标准。

**Non-Goals:**

- 三个自研插件（Excalidraw、drawio、截图+图片编辑）的开发——各自独立 change。
- `node_modules` 依赖级修剪、构建产物体积优化、性能调优。
- 三桌面平台（Windows/macOS/Linux）中任何一个的裁剪。
- 代码重构或与精简无关的清理。

## Decisions

### D1：物理删除，而非配置禁用

被移除的功能直接删除源码，而不是用 `product.json`/设置项隐藏。理由：用户目标是"极致精简"，禁用会残留全部维护与编译成本。备选（产品配置隐藏）被否：体积与攻击面不变，仅省了 UI 入口。唯一例外见 D6 的回退标准——回退时允许"仅隐藏入口"作为临时态，且不违反 specs（specs 只约束入口不可达）。

### D2：由外向内的五阶段删除顺序

按依赖方向从叶子到根，每阶段结束以"类型检查 + 相关测试通过"为门禁：

1. **内置扩展裁剪**（`extensions/`）：删除不在保留清单内的扩展目录，并同步修剪 `package.json`（builtIn 引用）、`.vscodeignore` 类配置与引用这些扩展的测试夹具。此阶段不触碰 `src/`。
2. **产品配置**：`product.json` 清理（遥测、更新、gallery 相关字段显式置空/移除）、`package.json` 中 web/server 专属脚本标记。
3. **workbench contrib 与扩展平台外围**：按保留/删除清单逐个移除 contrib；同一"功能族"一次性提交（如 SCM 族 = scm + git + timeline + mergeEditor + multiDiffEditor）。
4. **AI/chat 族**（最高风险，见 D6）。
5. **web/server 形态**：删除 `src/vs/server`、`src/vs/code/browser`、`workbench.web.*` 入口、远程扩展，清理构建/CI 引用。
6. **新增 `vue-basics`**（可与阶段 1 并行，互不依赖）。

### D3：contrib 移除的标准操作

对每个 contrib：删除目录 → 移除主文件中的注册（`registerWorkbenchContribution`、singleton `registerSingleton`、`workbench.common.ts`/`workbench.desktop.main.ts` 的 import）→ `pnpm run typecheck-client` 收敛 → `pnpm run oxlint <changed files>` → 运行受影响模块的单元测试（`scripts/test.sh` + `--grep`）。跨 contrib 的公共引用以类型检查驱动修剪，遇到被无关功能引用的 platform 服务时：保留服务与接口，仅删 UI/入口层，并在 tasks.md 标注遗留。

### D4：web/server 裁剪边界

- 删除：`src/vs/server/`、`src/vs/code/browser/`、`workbench.web.main.ts` 及 web 专属配置服务、远程 contrib/扩展（`tunnel-forwarding`、`vscode-test-resolver`）。
- 保留：全部 `**/browser/**` 层源码、`electron-browser` 层、以及虽以 remote 命名但被桌面路径引用的服务接口（由类型检查判定）。
- 验证：`pnpm run valid-layers-check` 保持通过，桌面编译产物可启动。

### D5：vue-basics 实现

新增内置扩展 `extensions/vue-basics/`：

- `language-configuration.json` + `package.json`（contributes：languages + grammars，文件扩展名 `.vue`，语言 id `vue`）。
- TextMate grammar：`scopeName: source.vue`，模板段按 `text.html.basic`（依赖 `html` 扩展的语法，通过 include 引入）、样式段按 `source.css`、脚本段按 `source.ts` 嵌入。语法本体采用 vuejs 官方 Vue TextMate grammar（Volar 系仓库维护的 vue.tmLanguage.json），必要时精简为段级 include 结构。
- 备选方案（仅把 `.vue` 映射到 html 语法）被否：丢失 script/style 段语义，且与"Vue 相关"需求不符。
- 验证：`vscode-colorize-tests` 中补一条 `.vue` 快照用例。

### D6：AI/chat 族的移除深度与回退标准

`contrib/chat` 与 platform 的 `agentHost`/sessions 体系耦合最深。策略：

- 先删外围（`inlineChat`、`mcp`、`agentsVoice`、`speech`、`copilot` 扩展、`prompt-basics`），每步独立提交并验证。
- 最后处理 `contrib/chat` 本体；若单轮类型修复涉及文件数超过 100 或出现跨层契约破坏（platform 服务被非 AI 功能依赖），停止物理删除，回退为"删除入口 + 默认隐藏"，将完整移除记录为后续 change。
- 回退不违反 `feature-surface` 规格（其要求为"入口不可达"，物理删除深度是实现选择）。

### D7：extensions gallery 外围清理

保持 `product.json` 无 `extensionsGallery`（现状），移除仅服务市场的入口层：在线搜索/推荐/检查更新 UI 与未配置 gallery 时的误导性提示文案。`IExtensionGalleryService` 及扩展管理内部契约不做深度重构——其存在不影响无网络行为，深度修剪收益低、风险高。

### D8：验证策略

- 每阶段门禁：`pnpm run typecheck-client` + 变更文件 oxlint + 受影响单元测试；不运行全量构建作为例行检查（遵循仓库 copilot 指引）。
- 阶段 5 结束：`pnpm run valid-layers-check`。
- 最终手工 smoke 清单：打开/编辑 `.md`/`.ts`/`.js`/`.vue`（高亮正确）、Markdown 预览（含公式）、图片预览与粘贴截图、文件夹打开/搜索/快速打开、设置与主题切换、本地 VSIX 安装一个含 webview 的测试插件、确认命令面板搜不到已移除功能的命令。

## Risks / Trade-offs

- [上游同步冲突面变大] → 本 change 的删除清单即对照清单；精简基线单独打 git tag；后续同步上游改用 cherry-pick 评估而非直接 merge。
- [AI/chat 移除连锁过深] → D6 的定量回退阈值；回退态仍满足 specs。
- [误删 browser 层导致渲染进程崩溃] → D4 保留清单 + 类型检查 + smoke 清单首项即桌面启动验证。
- [被移除功能在测试夹具/CI 中的引用（如 colorize 测试引用语法扩展）] → 阶段 1 内同步修剪，测试运行失败即暴露。
- [electron-main/platform 层残留孤儿代码] → 类型检查驱动清理；允许记录遗留项，不做无门禁的深挖。
- [删除内置扩展后用户既有工作区设置引用失效（如默认格式化器指向被删扩展）] → 影响限于本机偏好，属预期行为，不做迁移逻辑。

## Migration Plan

无数据迁移：用户数据即工作区文件与偏好，精简不触碰。回滚方式：按阶段独立提交，任意阶段可 `git revert` 到上一个可运行基线；精简完成点打 tag 作为长期回滚锚点。

## Open Questions

（无——影响规格或任务拆分的问题均已在提案阶段与用户确认；`emmet` 删除、`localHistory` 保留等为已记录假设，评审时可推翻后更新 proposal。）
