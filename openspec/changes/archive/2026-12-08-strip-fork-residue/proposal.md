# Proposal：清理硬分叉遗留——依赖、构建工具链与仓库身份

## Why

`slim-to-notes-app` 删掉了功能面，但支撑这些功能的**外围**基本没动，仓库现在处于"功能已消失、成本还在"的状态：

- **依赖仍占 3.0G**：仅服务已删 AI/语音/远程能力的重型 SDK 还挂在 `package.json` 上——`@openai/codex` 363M、`@anthropic-ai/claude-agent-sdk` 259M、`@microsoft/copilot-sdk` 233M、`foundry-local-sdk` 147M，合计约 1.0G，加上其传递依赖（`@azure/msal-node-runtime`、`@napi-rs/canvas` 等）更多。
- **删除不彻底，且有实际运行影响**：`contrib/welcomeOnboarding` 与 `workbench/services/agentsMode` 仍分别在 [workbench.common.main.ts:363](file:///Users/cheekhan/Documents/GitHub/vscode/src/vs/workbench/workbench.common.main.ts#L363) 和 [workbench.desktop.main.ts:53](file:///Users/cheekhan/Documents/GitHub/vscode/src/vs/workbench/workbench.desktop.main.ts#L53) 注册——前者与 `feature-surface` 的"不展示新手引导"要求直接冲突；`contrib/chat/test`（55 个文件）、`contrib/notebook/test` 等只剩孤儿测试。
- **已确定硬分叉，但仓库身份仍是 microsoft/vscode**：`product.json` 仍是 `Code - OSS` / `code-oss`，并沿用微软的 win32 安装 AppId GUID；`.github/` 有 220 个上游专属自动化文件（issue 分类、codeql、dependabot、insiders、learnings、skills、agents）；`copilot_shim`（Rust）仍被打包进产品 `bin/copilot-shim/copilot`（[gulpfile.vscode.ts:429](file:///Users/cheekhan/Documents/GitHub/vscode/build/gulpfile.vscode.ts#L429)）。

本变更的目标是让 fork 从"删了功能的 vscode"变成"自己的产品底座"：依赖只留下真正被引用的，构建链只留下桌面产物，仓库身份归属自己。

## What Changes

**依赖清单（阶段 1）**

- **BREAKING**：从根 `package.json` 移除仅服务已删功能的依赖：`@openai/codex`、`@anthropic-ai/claude-agent-sdk`、`@microsoft/copilot-sdk`、`foundry-local-sdk`、`@vscode/copilot-api`、`@microsoft/dev-tunnels-*`（4 个）、`@devcontainers/cli`、`@vscode/sandbox-runtime`、`libsodium-wrappers`、`@playwright/cli`、`c8`、`oxlint-tsgolint`、`@vscode/test-cli`、`@vscode/component-explorer-cli` 及 8 个零引用 `@types/*`（审计结论见 design D1）。
- 保留但标注：`mermaid` 是 `@vscode/markdown-editor` 的传递依赖，服务已保留的 Markdown 预览，**不删**；`@xterm/*`、`@vscode/ripgrep`、`@vscode/vscode-languagedetection`、`@monaco-editor/*` 等仍被存活代码引用。
- 重新生成 `pnpm-lock.yaml`（按既有环境约束走 npmjs registry）并通过 `--frozen-lockfile` 校验。

**构建工具链与产物（阶段 2）**

- **BREAKING**：删除仅服务已删能力的构建目录：`build/agent-sdk/`、`build/agentHost/`、`build/codex/`、`build/dictation-runtime/`、`build/vite/`、`build/copilot-migrate-pr.ts`。
- **BREAKING**：整体移除 CI 层（用户决策，见 design D8）：`build/azure-pipelines/`（163 文件，Azure DevOps 专属且本 fork 不可能执行）、`.github/workflows/`（19 个 / 8500 行，含 issue-triage、chat-perf、sessions-e2e 等已死作业）、`.github/actions/`、`rulesets/`、`codeql/`、`hooks/`、`endgame/`、`agents/`、`commands*`、`aw/`、`learnings/`、`dependabot.yml`，以及 23 个仅断言流水线 YAML 结构与作业行为的 `build/lib/test/` 用例。因整树一起删除，原本需要的"移植 14 个被复用脚本 + 改写 60–70 处调用点"归零；仅 `build/azure-pipelines/darwin/*.plist`（产品打包签名依赖）迁往 `build/darwin/entitlements/`。
- **BREAKING**：产品不再打包 Copilot 原生模块：删除 `copilot_shim/`（Rust 588K + 其 CI 作业、detect-changes 规则、`build/lib/copilot.ts` 及测试），使产物中不出现 `bin/copilot-shim/`。
- 清理 `build/gulpfile.vscode.ts`、`build/npm/dirs.ts`、`build/npm/postinstall.ts`、`build/filters.ts`、`build/ripple/vscode.jsonc`、`.eslint-allowed-*`、`.vscode/launch.json`/`tasks.json` 对上述目录的引用；移除 `codex:gen-protocol`、`codex:check-protocol`、`install-latest-component-explorer`、`setup-feed` 等失效 npm 脚本。
- 保留：`build/next/`（当前 transpile/build-fast 主路径）、`build/checker/`（valid-layers-check）、`build/rspack/`、`build/monaco/`、`build/{darwin,win32,linux,alpine}/` 三桌面打包链、`.github/copilot-instructions.md`（架构文档，被 `AGENTS.md` 与 postinstall 引用）。

**已删功能残渣（阶段 3）**

- **BREAKING**：注销并删除 `contrib/welcomeOnboarding`（含 `theme-preview-*.svg` 等媒体）；`workbench/services/agentsMode` 因仍参与桌面启动与工作区持久化，需先判定"agents 模式"概念能否退场（判定标准见 design D5）。
- 删除纯快照孤儿：`contrib/{chat,notebook,terminalContrib,testing,update}` 共 125 个 `.snap`，无对应测试文件、无外部引用。
- 注销并删除仍注册但已无存活消费者的服务：`workbench/services/{mcp,encryption,tunnel,process,update,localTranscription}`（注册点集中在 `workbench.desktop.main.ts:41/60-64/84/99`）、`workbench/browser/parts/sessions`、`platform/agentPlugins`（全仓 0 引用方）、`platform/localTranscription`。
- 清理只靠专项扫描才能发现的悬空配置：`eslint.config.js` 的 564 条具体路径中 **187 条已不存在**、`.eslint-ignore` 27 行指向已删扩展目录、`test/smoke/package.json`（dev-tunnels/ssh2/kerberos 夹具，`test/smoke/src` 中 0 处使用）、`pnpm-workspace.yaml` 的 `allowBuilds`/`overrides` 残留、`.vscode-test.js`、`build/npm/dirs.ts`。
- **不删**（已核实仍被存活代码使用）：`contrib/issue/common` 的 `IIssueService`（`contrib/extensions` 的"报告扩展问题"动作仍依赖）、`contrib/tags`、`services/{userDataSync,remote,authentication,notebook,terminal,policies}`。

**仓库身份（阶段 4）**

- **BREAKING**：`product.json` 换成自己的品牌：`nameShort`/`nameLong`/`applicationName`/`dataFolderName`/`urlProtocol` 由用户确认命名，**重新生成** win32 `AppId` GUID（不得沿用微软的值），删除 `serverApplicationName` 等已废弃的服务端字段。
- 删除其余上游专属仓库外围（CI 流水线部分已在阶段 2 完成）：`.github/` 中的 issue forms、`classifier.json`、`similarity.yml`、`insiders.yml`、`sandbox.yml`、`CODEOWNERS`、`CODENOTIFY`、`.mention-bot`、`.mailmap`、`.lsifrc.json`；`skills/`（1.2M）与 `instructions/`（580K）按内容逐个判定，至少删除与被删能力/流水线绑定的项（`azure-pipelines`、`bump-copilot-sdk`、`agent-host-e2e-tests`、`ci-artifact-testing` 等）；**保留** `.github/copilot-instructions.md` 作为架构说明，与根 `AGENTS.md` 一起精简。
- 重写 `README.md`、`CONTRIBUTING.md`、`SECURITY.md` 为本项目内容。
- **合规红线（不做删除）**：`LICENSE.txt`（MIT，上游代码的授权前提）、`ThirdPartyNotices.txt`、`cgmanifest.json`、`cglicenses.json` 必须保留；其中第三方清单需按裁剪后的实际依赖重新生成，而不是留着过时的 40 项语言扩展条目。

**明确不做**：功能面再裁剪（mermaid、`@vscode/markdown-editor`、mediaPreview、imageCarousel、localHistory、screenshotTool 全部保留）；`extensions/` 内各语言扩展的依赖（`@vscode/extension-telemetry`、`@vscode/sync-api-*`、`vscode-tas-client`）留待独立 change；运行时性能与产物体积调优；三桌面平台裁剪。

## Capabilities

### New Capabilities

- `dependency-surface`：产品允许携带的运行时/构建期依赖集合，以及"依赖必须可追溯到存活代码"的约束；超范围依赖的处置要求。
- `build-pipeline`：构建能力面——只产出桌面三平台产物，构建链中不得包含已删能力的打包步骤与原生模块。
- `repository-identity`：仓库与产品的对外归属（命名、协议、安装标识、文档、CI 自动化），以及第三方许可归属材料的保留要求。

### Modified Capabilities

（无——本变更不改变已归档 change 建立的功能面/平台面要求；`welcomeOnboarding` 注销是让 `feature-surface` 既有要求真正成立，属于实现补齐而非要求变更。）

## Impact

- **依赖**：根 `package.json`（约 30 项移除）、`pnpm-lock.yaml`（重生成）、`node_modules` 预期从 3.0G 降至约 1.8–2.0G。
- **目录**：`build/`（6 个子目录 + 2 文件）、`copilot_shim/`、`.github/`（220 个文件中的大部分）、`src/vs/workbench/contrib/welcomeOnboarding`、`src/vs/workbench/contrib/{chat,notebook,terminalContrib,testing,update}` 的快照残留、`src/vs/workbench/services/{mcp,encryption,tunnel,process,update,localTranscription,agentsMode,sessions}`、`src/vs/workbench/browser/parts/sessions`、`src/vs/platform/{agentPlugins,localTranscription}`、`test/smoke/`。
- **配置**：`product.json`（品牌字段 + chat/copilot/mcp/voice/sessions/tunnel 残留键）、根与 `build/` 的 `package.json` scripts、`.vscode/{launch,tasks}.json`、`eslint.config.js`（187 条悬空路径）、`.eslint-ignore`、`.vscode-test.js`、`build/npm/dirs.ts`、`pnpm-workspace.yaml`。
- **门禁**：`pnpm run typecheck-client`、`pnpm -C build run typecheck`、`pnpm run valid-layers-check`、`pnpm run test-extension -l vscode-colorize-tests`、smoke 测试、桌面产物启动验证；依赖变更额外要求 `pnpm install --frozen-lockfile` 通过。
- **风险**：删依赖可能破坏 `build/` 侧仍存活的引用（必须以编译 + 实际安装验证，不能只靠 grep）；`product.json` 改名会影响已有用户数据目录迁移（`dataFolderName` 变更后旧配置不会被自动读取，见 design 的迁移说明）；win32 AppId 更换意味着与官方 VS Code 视为不同安装。
