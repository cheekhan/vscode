# Notes

Code OSS 的硬分叉，作为**个人笔记应用**的基座：保留编辑器内核与 Markdown 预览，后续将由三个自建插件扩展笔记工作流（Excalidraw 手绘、drawio 图表、截图与图像编辑）。

本仓库不再与上游 `microsoft/vscode` 合并。上游特性按"只清残渣、不砍存活能力"的原则逐步移除。

## 当前状态

- 已移除：Copilot / Chat / Agent Host / Sessions 等 AI 能力及其构建管线、Azure Pipelines CI、上游仓库维护文件（`.github` 外围、issue 模板、上游 skills/instructions 中与已删能力绑定的条目）。
- 已精简：生产依赖与原生模块（ssh2、dev-tunnels、foundry-local-sdk、koffi 等）、构建脚本与测试配置中指向已删代码的引用。
- 仓库身份：`product.json` 已切换为本项目命名（`Notes`，应用名 `notes`，数据目录 `~/.notes`，URL 协议 `notes`，macOS Bundle ID `com.notes.notes`）。

## 环境要求

- Node.js 24（见 `.nvmrc`；当前开发基线 24.22.x）
- pnpm 12（见 `package.json` 的 `packageManager` 字段）
- macOS（arm64 开发基线）或 Linux；Windows 打包/启动脚本保留在仓库中，但未在本分叉上验证

## 构建与启动

```sh
pnpm install        # 安装依赖（根 workspace 与 build workspace）
pnpm run compile    # 编译源码
./scripts/code.sh   # 启动（macOS / Linux）
```

开发时可用 `pnpm run watch` 增量编译。启动后的产品名与数据目录来自 `product.json`（`Notes` / `~/.notes`）。

## 验证门禁

提交或分发前至少通过：

```sh
pnpm run typecheck-client                 # 客户端类型检查
pnpm run typecheck-test-unit              # 单元测试类型检查
pnpm -C build run typecheck               # 构建脚本类型检查
pnpm run valid-layers-check               # 分层依赖检查
pnpm install --frozen-lockfile            # 锁文件一致性
pnpm run test-extension -l vscode-colorize-tests   # 扩展集成测试（vscode-test）
pnpm run smoketest-no-compile             # 冒烟测试（需先执行 pnpm run compile）
```

## 目录结构

- `src/vs` — 编辑器与工作台源码（`base` / `platform` / `editor` / `workbench` / `code`）
- `extensions` — 随产品内置的扩展（上游快照，本分叉不在此层开发）
- `build` — 构建脚本（gulp）与打包配置
- `test` — 单元、集成、冒烟与自动化测试

## 许可

MIT，见 [LICENSE.txt](LICENSE.txt)。第三方组件与许可信息见 [ThirdPartyNotices.txt](ThirdPartyNotices.txt) 与 `cgmanifest.json`。
