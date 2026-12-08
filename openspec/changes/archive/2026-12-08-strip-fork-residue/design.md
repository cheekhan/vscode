# Design

## Context

见 proposal.md - Why。此处只记录影响做法的现状约束：

- 上一变更的门禁集已被验证可用：`pnpm run typecheck-client`、`pnpm run typecheck-test-unit`、`pnpm -C build run typecheck`、`pnpm run gulp compile-extensions`、`pnpm run valid-layers-check`、`pnpm run test-extension -l vscode-colorize-tests`、`pnpm run smoketest-no-compile`。本轮沿用，不新增门禁形式。
- AI SDK 与被删能力**并非零引用**：它们被 `build/` 工具链引用（`build/agent-sdk/produce.ts`、`build/codex/generate-protocol.mjs`、`build/dictation-runtime/*`、`build/lib/copilot.ts`），且 `build/gulpfile.vscode.ts` 会把 Copilot 原生模块改名注入产物 `bin/copilot-shim/`。因此"删依赖"与"删构建脚本"在编译与 postinstall 层面互为前提。
- 构建主路径已迁移到 `build/next/`（`transpile-client`、`build-fast` 均指向它）；`build/vite/` 仅被 `.vscode/launch.json`、`.vscode/tasks.json` 与 `src/vs/workbench/test/browser/componentFixtures/fixtureUtils.ts` 引用，未被任何 gulpfile 或 npm 脚本引用。
- `build/checker/`（valid-layers-check）、`build/rspack/`（`build/npm/dirs.ts:76` 登记）、`build/monaco/`（`gulpfile.editor.ts`）、`build/{darwin,win32,linux}` 属于存活构建面。
- 环境约束沿用上轮记录：本机 Node 26 需 `VSCODE_SKIP_NODE_VERSION_CHECK=true`；联网脚本需 `NODE_USE_ENV_PROXY=1`；锁文件重生成须用 `--registry=https://registry.npmjs.org/`（npmmirror 缺平台专属包）。
- 上游许可：产物仍包含 MIT 许可的上游代码，`LICENSE.txt` 与第三方声明属于合规材料，不属于"上游外围可直接删"的范畴。

## Goals / Non-Goals

**Goals:**

- 让"依赖已移除"与"能力已移除"两件事在仓库里同时成立，且以可量化的体积差验证。
- 给出可分档推进、可逐档回滚的删除顺序，避免出现"依赖删了构建链报错"的中间破态。
- 把仓库身份切换成一次性完成的动作，避免改名与标识变更散落到多个提交造成数据目录反复迁移。

**Non-Goals:**

- 不改变对外功能面（保留清单内的 mermaid 预览、新 markdown 编辑器、mediaPreview、localHistory、screenshotTool 等一律不动）。
- 不做 `extensions/` 内各语言扩展自身依赖的清理（`@vscode/extension-telemetry`、`@vscode/sync-api-*`、`vscode-tas-client`）——留作独立变更。
- 不做 `src/vs/platform/**` 孤儿服务的深度重构（`remote`、`tunnel`、`mcp`、`chat` 被 81 个存活文件引用，需要依赖倒置，属另一量级工作；`platform/agentPlugins` 经检索为 0 引用，已纳入本轮）。
- 不做产物体积优化、sourcemap/压缩调优、启动性能调优。
- 不追求 `.git` 历史瘦身（107M，需 BFG/filter-repo 这类重写历史操作，风险与收益不匹配）。

## Decisions

### D1：依赖判定采用"静态引用 + 安装实测"双判据，分三档处置

单纯 grep 会产生两类误判：漏掉 `build/` 侧引用（误删导致构建断链）与漏掉传递依赖（以为省了体积其实没省）。做法：对候选包先做跨 `src build extensions scripts test cli .github` 的引用检索并记录引用文件，再从 `package.json` 移除并执行 `pnpm install`（严格锁文件模式）+ 桌面编译；任一步失败即回滚该条目并标注"仍被引用"。

分档：

- **确定删除**：零引用（24 项，含 `@devcontainers/cli`、`@microsoft/dev-tunnels-*`、`libsodium-wrappers`、`@vscode/sandbox-runtime`、`c8`、`@vscode/test-cli` 及 8 个 `@types/*`）。
- **随构建工具链同提交删除**：`@openai/codex`、`@anthropic-ai/claude-agent-sdk`、`@microsoft/copilot-sdk`、`foundry-local-sdk`、`@vscode/copilot-api`——引用只存在于本轮要删的 `build/` 目录内。
- **保留**：`mermaid`（`@vscode/markdown-editor` 的传递依赖，服务已保留的 Markdown 预览）、`@xterm/*`（`platform/terminal` 存活部分）、`@vscode/ripgrep`、`@vscode/vscode-languagedetection`、`@monaco-editor/*`、`@microsoft/1ds-*`（`platform/telemetry` 仍在）。

备选（全量审计 152 个依赖条目）被否：收益集中在前 6 项（约 1.0G），长尾项需要逐个跑安装实测，成本高于价值；长尾留作后续变更。

### D2：删除顺序按"构建链与依赖成对移除"

阶段顺序：A 构建工具链 + 对应依赖（成对） → B `copilot_shim` 与产物注入 → C `src/` 残渣与注册注销 → D 仓库身份。

每组内，"删除引用方脚本"与"删除被引用依赖"必须落在**同一批改动**：否则 `pnpm install` 的 postinstall（`build/npm/postinstall.ts`、`build/npm/dirs.ts` 登记的子工程）或 `pnpm -C build run typecheck` 会立即断裂，无法区分是哪一步造成的破坏。备选（先删依赖再删脚本）被否：中间态必然编译失败。

用户要求**全程不提交**，因此 D2 原本的"按提交二分"不成立。替代回滚手段：基线 tag `fork-hygiene-baseline`（已建，指向 `e522ff37`）+ 每个阶段结束在 tasks 备注里记录该阶段的门禁实测结果。阶段内破坏时以 `git diff` 对照该阶段改动清单定位，而不是 `git revert`；整体回滚用 `git checkout -- .` / `git clean -fd`（**注意会带走未跟踪的新文件，执行前需确认**）。

### D3：`copilot_shim` 整体删除，而非仅跳过注入

`copilot_shim/` 是 Copilot CLI 的原生启动 shim，唯一用途是把已删能力装进产物。做法：删目录 + 删 `build/lib/copilot.ts` 及其测试 + 删 `build/gulpfile.vscode.ts:429` 的注入与 `gulpfile.vscode.win32.ts` 的配套判断 + 删 `build/azure-pipelines/copilot-shim/`、detect-changes 规则与 PR workflow 作业、`build/lib/test/detectChanges.test.ts` 与 `build/lib/test/copilot.test.ts` 的相关用例。

备选（保留源码、在打包时加开关跳过）被否：硬分叉下无上游同步收益，且仍保留 Rust 工具链与 CI 作业成本。验证方式从"脚本存在"升级为"产物中无该文件"。

### D4：仓库身份切换一次完成，且不碰合规材料

`product.json` 的 `nameShort`/`nameLong`/`applicationName`/`dataFolderName`/`urlProtocol` 与各平台 AppId 同时变更，单个提交完成。理由：`dataFolderName` 每变一次，开发机上的用户数据就要手工搬一次。

- 各平台 `win32*AppId` MUST 新生成 GUID，不得沿用上游值（沿用会与官方安装互相识别）。
- 删除已废弃的服务端字段（`serverApplicationName` 等）——web/server 形态在上一变更已移除。
- 用户数据迁移采用一次性手工步骤（把旧数据目录复制到新目录），不写自动迁移代码：产品未发布，只有开发期配置，写迁移逻辑属于过度设计。
- `LICENSE.txt`、`ThirdPartyNotices.txt`、`cgmanifest.json`、`cglicenses.json` **保留**，只按裁剪后的实际依赖重生成/剔除条目。备选（一并删除以"去上游化"）被否：产物仍含 MIT 上游代码与第三方组件，删除即违反许可义务。

### D5：`src/` 残渣分三类处置，先注销再删目录

按"是否仍有存活消费者"分三类，判定证据来自跨 `src build scripts test cli .github` 的引用检索 + 类型检查实测：

- **纯快照孤儿**（可直接删）：`contrib/{chat,notebook,terminalContrib,testing,update}` 共 125 个 `.snap`，仓库内无对应 `.test.ts`，0 处外部引用。
- **仍注册但无存活消费者**（先注销 import 与 `registerWorkbenchContribution`，再删目录）：`workbench/services/{mcp,encryption,tunnel,process,update,localTranscription}`（注册点集中在 `workbench.desktop.main.ts:41/60-64/84/99`，外部引用数 1–4 且均为注册语句或类型引用）、`platform/agentPlugins`（全仓 0 引用方）、`workbench/browser/parts/sessions`（唯一引用者是自身测试）。顺序颠倒会让"编译失败"与"删多了"混在一起，无法二分。
- **确有存活消费者，不删**（本轮明确排除，避免误伤）：`contrib/issue/common`（`IWorkbenchIssueService` 仍被 `contrib/extensions` 的 `extensionsActions.ts:77`、`reportExtensionIssueAction.ts:9` 使用）、`contrib/tags`、`services/{userDataSync,remote,authentication,notebook,terminal,policies}`。`workbench/services/agentsMode` 属边界情形——除注册外还参与桌面启动路径（`desktop.main.ts:17-19`）与工作区目录持久化（`folderLocationPersistence.ts:19`），需先判定"agents 模式"概念能否整体退场，再决定删除或记遗留。

`platform` 层的 `remote`/`tunnel`/`mcp`/`chat` 被 81 个存活文件（173 处）引用，需要依赖倒置，本轮只做**引用计数记录**不删——与 D1 的长尾逻辑一致：这类改造是独立变更。

工具配置中的悬空引用（`eslint.config.js` 564 条具体路径中 187 条已不存在、`.eslint-ignore` 27 行指向已删扩展目录）一并清理：这类条目不会导致编译失败，因此**只能靠专项扫描发现**，是本轮最容易被漏掉的一类残渣。

### D6：验证补上"产物级"一项

沿用门禁集之外，增加两项本变更特有的判据：

- 依赖体积量化：变更前后 `du -sh node_modules`、`du -sh .pnpm` 记录差值，作为 proposal 收益的实际核对（预期 3.0G → 约 1.8–2.0G）。
- 产物纯净性：实际执行一次桌面打包（或最小产物组装），检查产物中无 `bin/copilot*`、无 agent SDK 目录、无 dictation 运行时；并检查 `out/` 编译产物无对已删 `build/` 目录的引用。

### D7：回退阈值沿用上一变更标准

单轮修复涉及文件数超过 100、或出现跨层契约破坏（被删对象仍被非目标功能引用）时，退化为"仅注销入口/仅移除清单条目"，把物理删除记为后续变更。回退不违反本轮 specs：`repository-identity` 与 `build-pipeline` 的判据都定义在"产物与命令可观察结果"层面。

### D8：`build/azure-pipelines/` 与 `.github` 自有 CI 一并删除，不移植

apply 阶段实测：`build/azure-pipelines/` 163 文件 / 1.4M 本身是 Azure DevOps 专属，本 fork 在 GitHub 上不可能执行；但 `.github/workflows`（19 个 / 8500 行）与 `.github/actions`（13 个）反过来依赖其中 14 个脚本（`win32/exec.ps1`、`win32/listprocesses.bat`、`linux/{setup-env.sh,apt-retry.sh,xvfb.init}`、`common/{computeBuiltInDepsCacheKey,computePnpmStoreCacheKey,cacheKeys,checkNativeOptionalDeps,useRunnerNodeForServer,extract-telemetry,sign,sign-win32}.ts`、`common/wsl.psm1`），另有两类非 CI 依赖：

- `build/darwin/sign.ts` 与 `sign-server.ts` 读取 `build/azure-pipelines/darwin/*-entitlements.plist`（**产品打包路径**，不是 CI 专属）。
- `build/gulpfile.vscode.win32.ts:26` 拼出 `common/sign-win32.ts` 作为 Inno Setup 的 `/sesrp=` 签名器。
- `build/lib/test/` 中 **20 个**单测 import 或整目录扫描 AZDO 模块，删树即破 `pnpm run typecheck-test-unit`。

若只删 AZDO 而保留 GitHub CI，代价是移植 14 脚本 + 5 plist、改写 60–70 处调用点、删 20 个单测——为一个个人笔记 fork 保留它多半不会按原样运行的上游 PR 矩阵（workspace images、pnpm store 缓存、三平台 Electron 测试作业、copilot-setup-steps、issue-triage 2154 行、chat-perf、sessions-e2e）。用户选择**连自有 CI 一起删**，故：

- 删 `build/azure-pipelines/`（整树）、`.github/workflows/`、`.github/actions/`、`.github/rulesets/`、`.github/codeql/`、`.github/hooks/`、`.github/endgame/`、`.github/commands*`、`.github/agents/`。
- 上述移植代价归零；20 个 AZDO 相关单测随之删除（它们验证的是流水线行为，不是产物行为）。
- **例外必须保留**：`build/azure-pipelines/darwin/*.plist` 先移到 `build/darwin/entitlements/` 并改 `build/darwin/sign.ts`/`sign-server.ts` 的路径——打包签名属于存活构建面。`common/sign-win32.ts` 走 ESRP（微软内部签名服务），本 fork 无法使用，连同 `gulpfile.vscode.win32.ts` 的 `--sign` 分支一起移除，保留无签名的 win32 打包能力。
- `.github/copilot-instructions.md` **保留**：`AGENTS.md` 指向它，且 `build/npm/postinstall.ts:198` 用它生成 `.claude/CLAUDE.md` 软链；删除会让架构说明断链。
- `.github/skills/`（1.2M）、`.github/instructions/`（580K）按内容逐个判定，仅删与被删能力/已删流水线绑定的项（`azure-pipelines`、`bump-copilot-sdk`、`agent-host-e2e-tests`、`ci-artifact-testing`、`smoke-tests` 中的流水线章节等），归入 5.2。
- `test/smoke/wslDevContainer.ps1`、`test/sanity/scripts/run-win32.cmd` 依赖 `common/wsl.psm1` 且使用 `##vso[task.logissue]` 流水线宏——属 AZDO 供给脚本，随流水线一起删；`test/sanity/src/runWsl.ts` 若无其他消费者一并处理。

备选（移植保留）被否：为一个不再与上游合并、也不发布到多平台的个人 fork 维护 60+ 处 CI 路径改写，投入没有对应产出。备选（连 `.github/copilot-instructions.md` 一起删）被否：它是当前唯一的架构文档，且被仓库根 `AGENTS.md` 与 postinstall 硬引用。

## Risks / Trade-offs

- [删依赖导致 `pnpm install` 或构建链断裂且难以定位] → D2 的成对移除 + 每阶段结束记录门禁实测；用户要求不提交，故定位手段是"按阶段改动清单比对 `git diff`"而非提交二分，回滚依赖基线 tag。
- [传递依赖误判：删了直接声明但实际仍被间接需要的包] → 以安装与编译实测为准，不采信静态检索结论（D1）。
- [改名后既有工作区/键位/主题配置不被读取] → `dataFolderName` 变更前完成一次性手工复制；变更说明中明确列出受影响路径。
- [第三方声明清单与新依赖不一致，形成合规缺口] → AZDO 树删除后重生成脚本（`build/azure-pipelines/oss/*`、`common/downloadNotice.ts`）已不存在，D8 已确认可接受：**6.4 走手工剔除**已删依赖条目，不做重生成。`LICENSE.txt` 与三个声明文件本身保留。
- [删除 `.github` 自有 CI 后，本 fork 无任何自动化门禁（编译、分层、clean-git-state 校验只能本地手跑）] → 用户确认接受；门禁集仍在 `package.json` 脚本里（`typecheck-client`、`valid-layers-check`、`compile-client`），由 6.1 人工执行替代流水线。`check-clean-git-state.sh` 若不属于 `.github/workflows` 则保留。
- [删除 20 个 `build/lib/test/` 单测降低 build 侧测试覆盖] → 这些用例断言的是流水线 YAML 结构与 AZDO 作业行为（testCheckpoint 模板、privilegedConnections、sanityTestSelection、workspaceImage、publishGate、cacheKeys、runWithTimeout、sign/esrp  stall、checkNativeOptionalDeps 等），随被验证对象一起消失，不整目录删 `build/lib/test/`。附带影响：`build/lib/detectChanges.ts` 的唯一消费者是 `.github/actions/detect-changes`，CI 删除后它成为新的孤儿，需在 2.2 一并判定。
- [`.vscode/launch.json` 中依赖 `build/vite` 的调试配置删除后，组件级调试能力下降] → 该能力服务的是已删的 component-explorer/新编辑器调试路径；如后续需要，走独立变更恢复，不在本轮保留。
- [产物级验证需要完整打包，耗时远超常规门禁] → 只在阶段 A/B 结束各跑一次，其余阶段用编译与 grep 级检查替代。

## Migration Plan

1. 打 tag 作为本轮基线（沿用上一变更的 `slim-notes-baseline` 之后新增 `fork-hygiene-baseline`）。
2. 按 D2 阶段顺序推进，每阶段结束跑对应门禁并把实测结论写进 tasks 备注（**用户要求全程不提交**，改动留在工作树）。
3. 阶段 D（身份切换）放最后执行，避免开发期反复搬迁用户数据目录。
4. 完成后 `pnpm install` 与桌面启动由使用者手工确认一次，再由用户自行提交与归档本变更（specs 合入 `openspec/specs/`）。

回滚：依赖基线 tag `fork-hygiene-baseline`。工作树未提交，因此 `git checkout -- .` 只能恢复已跟踪文件、`git clean -fd` 会连带删除本轮新建的未跟踪文件（含 `openspec/changes/strip-fork-residue/`），执行前需确认范围；依赖清单回滚后须重新 `pnpm install` 恢复 `node_modules`（该目录不入库，无残留风险）。

## Open Questions

（无阻塞性问题。以下取值需在 apply 阶段由用户给出，不影响 specs 与任务拆分：`product.json` 的具体命名与 `urlProtocol` 字符串、各平台新 AppId、`README` 定位文案的措辞、第三方声明采用重生成还是手工剔除。其中命名取值会在进入阶段 D 前询问。）
