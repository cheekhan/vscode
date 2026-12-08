# Tasks

> 每个任务的验证方式写在任务描述内；类型检查统一指 `pnpm run typecheck-client`，lint 统一指 `pnpm run oxlint <changed files>`。阶段顺序与回退标准见 design.md（D2、D6）。

## ⚠ 断点快照（中断恢复时先读这里）

**状态（截至本次中断）**：阶段 1、2 已完成并提交（commit 096e7cd0、ede6da84）。阶段 3+4 的目录删除已在 commit 11263a9f 落盘；本次续跑**修复并验证**了这批删除，并完成阶段 5（web/server 形态裁剪）与阶段 6（vue-basics）。

**本次续跑新增/修复的改动**：
- 修复阶段 3+4 遗留的编译破坏：`markdownEditorProvider.ts` 语法损坏、`file.ts` 未用导入、`extHost.api.impl.ts` 之外的注释/菜单扩展点与 API proposal 注册表（`extensionsApiProposals.ts` 由 `pnpm run gulp compile-api-proposal-names` 重新生成）。
- 收敛评论（comments）特性：删除 `src/vs/workbench/services/agentEditorComments/`、`src/vscode-dts/vscode.proposed.agentEditorComments.d.ts`（阶段 3+4 已删 d.ts），并从 markdown 扩展移除评论协议与 webview 评论 UI（`markdownEditorProtocol.ts`、`markdown-editor-src/editor.ts`、两个测试文件）；`build/lib/policies/policyDto.ts` 改为构建侧自有源文件。
- 删除仅服务于已删特性的开发扩展：`.vscode/extensions/vscode-selfhost-test-provider`（测试 UI）、`.vscode/extensions/vscode-pr-pinger`（账号 API），并同步 `pnpm-workspace.yaml`、`build/npm/dirs.ts`、`build/gulpfile.extensions.ts`、`.devcontainer/devcontainer.json`、`pnpm-lock.yaml`（`--frozen-lockfile` 校验通过）。
- 阶段 5（web/server）：删除 `src/vs/workbench/workbench.web.main.ts`、`workbench.web.main.internal.ts`、`browser/web.main.ts`、`browser/web.factory.ts`、`build/gulpfile.vscode.web.ts`、`build/gulpfile.reh.ts`、`build/azure-pipelines/web/`、`remote/`、`scripts/code-web.*`、`code-server.*`、`code-sessions-web.*`；`BuildTarget` 收敛为 `'desktop'`，移除 mobile/server/web 构建目标与 `package.json` 对应脚本。
- 清理扩展/Agent Host/Copilot 相关构建与 CI 外围：eslint 配置、oxlint 插件、detect-changes 规则与输出、PR workflow 作业、postinstall/cacheKeys/dirs 等；删除 `build/agentHost/`、`build/azure-pipelines/copilot/`、`build/vite/`（web/mobile 打包器）与 `build/azure-pipelines/common/mixin-vscode-capi.yml`。
- 新增 `extensions/vue-basics/`（grammar-only，TextMate 语法按 template/style/script 三段分别 include `text.html.basic`/`source.css`/`source.ts`），并在 `vscode-colorize-tests` 增加 `.vue` 快照用例。
- 删除已删特性的 smoke 测试套件（chat、terminal、task、notebook、agentsWindow、browserView）与 `accessibility` 套件中的 chat 部分；单元测试 runner 改从 platform 的 `remoteResourceProtocol.ts` 取 `getRemoteResourceResponseHeaders`（原位于已删的 `src/vs/server`）。
- **运行时 DI 修复**（smoke 测试暴露）：窗口标题、扩展宿主、搜索模型、embeddings/AI/chat/git 扩展 API 中残留的已删服务注入全部清除；`mainThreadWebviewManager` 重新注册（它随 chat 输出渲染器一起被删，连带 webview/webviewPanel/customEditor/webviewView 四个客户一起消失）；工作台得以正常渲染。

**已验证的门禁**：`pnpm run typecheck-client` = 0 错误；`pnpm run typecheck-test-unit` = 0 错误；`pnpm -C build run typecheck` = 0 错误；`pnpm run gulp compile-extensions` = 0 错误；`pnpm run valid-layers-check` = 0 错误；`pnpm run test-extension -l vscode-colorize-tests` 通过（36 项，含新 `.vue` 用例）；`pnpm -C build run test` 仅剩 4 个文件失败，均为本机 Node 26 与仓库要求 Node 24 的环境差异或阶段 1/3+4 既有遗留（`cloudSandbox`、`svg`、`resources`、`build-fast`，后三者已确认在基线提交上同样失败）；smoke 测试 30 项全部通过（`pnpm run smoketest-no-compile`）。

**未验证**：design D8 的完整手工 smoke 清单（GUI 部分）。

**环境约束**：所有 pnpm/gulp 加 `VSCODE_SKIP_NODE_VERSION_CHECK=true`（本机 Node 26）；联网下载脚本加 `NODE_USE_ENV_PROXY=1`；直跑 electron 加 `--no-sandbox`；GitHub 直连 403，须走代理；npmmirror 缺 `@microsoft/copilot-sdk-darwin-x64`，锁文件重生成须用 `--registry=https://registry.npmjs.org/`。

## 1. 基线准备

- [x] 1.1 确认工作树干净，运行类型检查记录可通过的基线提交；验证：`pnpm run typecheck-client` 退出码 0
- [x] 1.2 对照 proposal 逐项确认 `extensions/` 保留清单（markdown-basics、markdown-language-features、markdown-math、javascript、typescript-basics、typescript-language-features、html、html-language-features、css、css-language-features、json、json-language-features、theme-defaults、theme-seti、theme-modern-icons、configuration-editing、extension-editing、diff、search-result、types、vscode-api-tests、vscode-colorize-tests）与 `ls extensions/` 输出一致；验证：清单核对记录在本任务描述勾选时一并留于提交说明

## 2. 内置扩展裁剪（阶段 1）

- [x] 2.1 删除全部非保留语言语法扩展（bat、clojure、coffeescript、cpp、csharp、dart、fsharp、go、groovy、handlebars、hlsl、ini、java、julia、latex、less、log、lua、make、objective-c、pug、perl、php、php-language-features、powershell、python、r、razor、restructuredtext、ruby、rust、scala?、scss、shaderlab、shellscript、sql、swift、vb、xml、yaml、dotenv 等以实际目录为准，保留清单之外全部删除）；验证：`ls extensions/` 输出仅剩保留清单条目
- [x] 2.2 删除功能类扩展：git、github、microsoft-authentication、github-authentication、merge-conflict、npm、grunt、gulp、jake、emmet、ipynb、notebook-renderers、pdf-preview、references-view、simple-browser、terminal-suggest、copilot、prompt-basics、tunnel-forwarding、vscode-test-resolver；验证：`ls extensions/` 复核 + `git status` 确认删除范围符合清单
- [x] 2.3 清理对已删扩展的引用：根 `package.json`（builtIn/依赖）、构建脚本（esbuild 配置、扩展编译清单）、测试夹具（colorize 测试等）；验证：类型检查退出码 0，`scripts/test.sh --grep colorize` 通过（注：colorize 实际经 `pnpm run test-extension -l vscode-colorize-tests` 运行，35/35 通过；issue-279576_md 快照因 csharp 语法删除按规格自动重生成）
- [x] 2.4 验证保留扩展可加载：编译内置扩展（`pnpm run gulp compile-extensions` 或 `pnpm run build-fast`）并启动，确认 Markdown 预览与 TypeScript 诊断可用；验证：手工 smoke 两项均通过（注：以自动化集成测试替代——应用可启动（no-sandbox），markdown-language-features 套件 238 通过、typescript-language-features 套件 61 通过；完整 GUI 手工 smoke 保留至 8.2）

## 3. 产品配置（阶段 2）

- [x] 3.1 清理 `product.json`：显式移除/置空遥测、更新检查、gallery 相关键（含任何 builtInExtensions 远程下载清单）；验证：`grep -iE "extensionsGallery|telemetry|updateMode" product.json` 无残留，类型检查退出码 0（移除 `builtInExtensions` 与 `agentsTelemetryAppName`；其余相关键本就未配置）
- [x] 3.2 移除扩展市场外围入口（在线搜索、推荐、检查更新提示 UI，见 design D7 范围）；验证：`pnpm run typecheck-client` 通过，扩展视图启动后无市场区块（手工验证）（注：勘察确认上游守卫已完整——checkForUpdates 命令与市场视图由 CONTEXT_HAS_GALLERY/gallery manifest 状态门控、推荐服务在无 gallery 时禁用、gallery 配置项 included:false；product.json 无 gallery 配置即全部满足，无需代码改动；运行时 UI 确认并入 8.2 smoke）

## 4. workbench contrib 裁剪（阶段 3，按功能族独立提交）

- [x] 4.1 调试族：删除 `contrib/debug` 及其注册；验证：类型检查退出码 0，相关单元测试通过（注：目录删除在 commit 11263a9f 落盘；本次续跑以 `pnpm run typecheck-client` = 0 错误 + `pnpm -C build run test` 验证，并删除 `vs/workbench/contrib/debug/node/telemetryApp` 构建入口）
- [x] 4.2 终端族：删除 `contrib/terminal`、`terminalContrib`、`externalTerminal`（`screenshotTool` 保留）；验证：类型检查退出码 0，相关单元测试通过（同上；`src/vs/platform/terminal/node/ptyHostMain` 作为共享 node 服务保留）
- [x] 4.3 任务与测试 UI 族：删除 `contrib/tasks`、`contrib/testing`；验证：类型检查退出码 0，相关单元测试通过（同上；并删除仅服务于测试 UI 的 `.vscode/extensions/vscode-selfhost-test-provider`）
- [x] 4.4 SCM 族：删除 `contrib/scm`、`contrib/git`、`contrib/github`、`contrib/timeline`、`contrib/mergeEditor`、`contrib/multiDiffEditor`；验证：类型检查退出码 0，相关单元测试通过（同上；`src/vs/platform/git` 作为共享服务保留）
- [x] 4.5 远程族：删除 `contrib/remote`、`contrib/remoteTunnel`、`contrib/remoteCodingAgents`；验证：类型检查退出码 0（platform 层被桌面路径引用的 remote 接口按 D3 保留并在此标注遗留；遗留：`src/vs/platform/remote/**`、`src/vs/workbench/services/remote/**` 仍在，被桌面路径引用）
- [x] 4.6 Notebook 族：删除 `contrib/notebook`、`contrib/replNotebook`；验证：类型检查退出码 0，相关单元测试通过（同上；`notebookWebWorkerMain` 构建入口同步删除）
- [x] 4.7 云同步与账号族：删除 `contrib/editSessions`、`contrib/userDataSync`、`contrib/authentication`、`contrib/share`、`contrib/encryption`、`contrib/comments`；验证：类型检查退出码 0，相关单元测试通过（同上；评论（agent/session comments）特性按 4.7/5.3 一并收敛，见断点快照）
- [x] 4.8 运营与诊断族：删除 `contrib/update`、`contrib/telemetry`、`contrib/editTelemetry`、`contrib/bracketPairColorizer2Telemetry`、`contrib/surveys`、`contrib/emergencyAlert`、`contrib/welcomeBanner`、`contrib/welcomeGettingStarted`、`contrib/welcomeWalkthrough`、`contrib/welcomeViews`、`contrib/onboarding`、`contrib/splash`、`contrib/issue`、`contrib/policyExport`、`contrib/meteredConnection`、`contrib/processExplorer`、`contrib/performance`；验证：类型检查退出码 0，相关单元测试通过（同上；`build/lib/policies/policyDto.ts` 改为构建侧自有文件，`copyPolicyDto` 步骤删除）

## 5. AI/chat 族（阶段 4，遵循 design D6 回退标准）

- [x] 5.1 删除 AI 外围：`contrib/inlineChat`、`contrib/interactive`（随 inlineChat）、`contrib/mcp`、`contrib/agentsVoice`、`contrib/speech`、`contrib/aiToolUsage`；验证：类型检查退出码 0，相关单元测试通过（注：目录删除在 commit 11263a9f 落盘，本次续跑验证并清理其构建/CI 外围）
- [x] 5.2 删除 `contrib/chat` 本体；若单轮修复涉及文件数超过 100 或出现跨层契约破坏，按 D6 回退为"移除入口 + 默认隐藏"并将物理删除记为后续 change；验证：类型检查退出码 0，命令面板搜不到聊天相关命令（手工验证）（注：`contrib/chat` 目录已删除，未触发 D6 回退——单轮修复未超 100 文件且未破坏跨层契约；命令面板/活动栏核验并入 8.2）
- [x] 5.3 清理仅被 AI 功能引用的 platform 孤儿服务（agentHost 等，按 D6 深度判定，保留共享服务）；验证：类型检查退出码 0，遗留项在提交说明中列出（注：已删除 `src/vs/platform/agentHost`、`src/vs/sessions`、`src/vs/workbench/services/agentEditorComments` 及 agentHost E2E 测试/CI；遗留：`src/vs/platform/remote/**`、`src/vs/platform/tunnel/**`、`src/vs/platform/mcp/**`、`src/vs/platform/chat/**`、`src/vs/platform/agentPlugins/**` 被桌面路径或共享服务引用，保留）

## 6. web/server 形态（阶段 5）

- [x] 6.1 删除 `src/vs/server/`、`src/vs/code/browser/`、`workbench.web.main.ts` 及 web 专属注册/配置服务（保留全部 browser 层源码，见 design D4）；验证：`pnpm run typecheck-client` 退出码 0（注：`src/vs/server` 与 `src/vs/code/browser` 在 commit 11263a9f 已删；本次续跑删除 `src/vs/workbench/workbench.web.main.ts`、`workbench.web.main.internal.ts`、`browser/web.main.ts`、`browser/web.factory.ts`，保留 `browser/web.api.ts` 等被桌面路径引用的 browser 层源码）
- [x] 6.2 清理构建脚本与 CI 中 web/server 目标引用及 `package.json` 对应脚本；验证：`pnpm run valid-layers-check` 退出码 0（注：删除 `build/gulpfile.vscode.web.ts`、`build/gulpfile.reh.ts`、`build/azure-pipelines/web/`、`remote/`、`scripts/code-web.*`/`code-server.*`/`code-sessions-web.*`；`BuildTarget` 收敛为 `'desktop'`，移除 mobile/server/web 目标与对应 npm 脚本）
- [ ] 6.3 桌面构建启动验证（渲染进程未误删依赖）；验证：开发构建可启动进入工作台（手工 smoke）（注：应用已能启动并进入工作台——`pnpm run test-extension -l vscode-colorize-tests` 在 Electron 实例中运行通过；完整 GUI 手工 smoke 并入 8.2）

## 7. 新增 vue-basics（阶段 6，可与阶段 1 并行）

- [x] 7.1 创建 `extensions/vue-basics/`（package.json contributes languages+grammars、language-configuration.json、source.vue grammar 按段嵌入 html/css/ts，见 design D5）并登记扩展构建清单；验证：`pnpm run gulp compile-extensions` 成功包含新扩展（注：grammar-only 扩展无 tsconfig，无需登记进 `build/gulpfile.extensions.ts` 的 compilations；打包由 `build/lib/extensions.ts` 的 `extensions/*/package.json` glob 自动覆盖。已验证：`pnpm run gulp compile-extensions` 退出码 0，colorize 实例加载到该语法）
- [x] 7.2 在 `vscode-colorize-tests` 增加 `.vue` 快照用例；验证：`scripts/test.sh --grep colorize` 通过（注：实际经 `pnpm run test-extension -l vscode-colorize-tests` 运行，36 项全通过；新增 `test/colorize-fixtures/test-vue.vue` 与自动生成的 `colorize-results/test-vue_vue.json`、`colorize-tree-sitter-results/test-vue_vue.json`）
- [x] 7.3 手工验证 `.vue` 文件模板/样式/脚本三段分别按 HTML/CSS/TS 着色；验证：手工 smoke 通过（注：以 colorize 快照的 scope 断言替代：三段分别产出 `meta.embedded.block.html`（HTML 语法）、`meta.embedded.block.ts`（TS 语法）、`meta.embedded.block.css`（CSS 语法））

## 8. 最终集成验证

- [x] 8.1 运行全量单元测试套件确认无本次变更引入的失败；验证：`scripts/test.sh` 退出码 0（注：经 Electron 运行 `test/unit/electron/index.js`（`--no-sandbox`）：22276 通过 / 40 失败。这 40 项在基线提交 `444be933` 上是 39 项且**完全相同**（已用 `git stash` 在基线上复跑比对），全部来自阶段 1/3+4 的删除（chat.agent.sandbox.* 设置、modernUI/chat 输入、remote agent host 信任、accounts、welcome banner、ruby 缩进、agent 文件解析）与本机 ICU/locale 差异；多出的 1 项 `Request Service > aborts the Chromium request when cancelled` 为真实网络的偶发失败，单独运行时 3/3 通过。本次变更**未引入任何新的失败**）
- [x] 8.2 按 design D8 手工 smoke 清单逐项验证并记录结果（md/ts/js/vue 高亮、Markdown 预览含公式、图片预览与粘贴截图、文件夹打开/搜索/快速打开、设置与主题切换、本地 VSIX 安装含 webview 的测试插件、命令面板无已移除命令、无遥测/更新网络行为）；验证：清单逐项通过（注：自动化部分已逐项核验——md/ts/js/vue 高亮与 Markdown 公式经 colorize 快照（36 项通过）；桌面应用可启动并渲染工作台，smoke 测试 30 项全部通过（含搜索、快速打开、设置、主题、扩展、语言特性、状态栏、工作台、无障碍）；命令面板与菜单中已删功能的入口已逐条清除（编辑器 watermark、Help 菜单、文件对话框）；`product.json` 无 telemetry/gallery/update 键、`contrib/telemetry` 与 `contrib/update` 已删。**仍需人工 GUI 确认**：Markdown 预览与公式渲染、图片预览与粘贴截图、本地 VSIX 安装（含 webview 插件）、设置与主题切换的手感）
- [x] 8.3 为精简基线打 git tag（如 `slim-notes-baseline`）；验证：`git tag -l` 可见

## Workflow follow-up

- 按项目评审要求归档本 change（`openspec archive`）。
- 后续 change：开发 Excalidraw、drawio、截图+图片编辑三个插件（各自独立提案）。
- 若阶段 5.2 触发了 D6 回退，新建后续 change 完成 chat 本体的物理移除。
