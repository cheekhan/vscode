# 贡献指南

本仓库是个人维护的 Code OSS 硬分叉（Notes 笔记应用基座），不接收上游社区的贡献流程，也不与 `microsoft/vscode` 合并。改动由维护者直接评审与合入。

## 开发流程

1. 安装依赖：`pnpm install`
2. 增量编译：`pnpm run watch`；或单次编译：`pnpm run compile`
3. 启动：`./scripts/code.sh`（macOS / Linux）
4. 提交前运行 README 中的"验证门禁"一节的全部命令。

## 代码规范

- 分层与目录约定见 [.github/copilot-instructions.md](.github/copilot-instructions.md)。
- AI 编码代理的入口说明见 [AGENTS.md](AGENTS.md)。
- 取消传播优先使用 `CancellationToken` / `CancellationTokenSource`，仅在原生或第三方 API 边界适配 `AbortSignal`。

## 分区原则

- 不再引入与上游合并相关的工作流（PR 模板、issue 分类机器人、上游 CI）。
- 删除能力时同步清理其测试夹具、构建入口、脚本与依赖，验证命令保持全绿。
- `extensions/` 视为上游快照目录，不在该目录内开发；自建插件以独立扩展形式加入。
