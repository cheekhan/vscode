# desktop-platform Specification

## Purpose

约束产品的运行形态：仅作为 Electron 桌面应用（Windows/macOS/Linux）构建与运行，移除 web 浏览器形态与远程服务器形态的入口、实现与构建目标。

## Requirements

### Requirement: 仅桌面运行形态
产品 SHALL 仅以 Electron 桌面应用形态构建和运行，覆盖 Windows、macOS、Linux 三个桌面平台。

#### Scenario: 启动产品
- **WHEN** 用户在桌面系统上启动产品
- **THEN** 得到完整可用的桌面编辑器窗口，功能与规格其余部分一致

### Requirement: web/server 形态移除
代码库 SHALL 移除 web 浏览器入口（`src/vs/code/browser`）与远程服务器实现（`src/vs/server`），构建脚本与 CI 中不再包含 web/server 发布目标。

#### Scenario: 目录与构建产物检查
- **WHEN** 检查源码目录与构建脚本
- **THEN** `src/vs/code/browser` 与 `src/vs/server` 不存在，构建产物中不包含 web/server 形态的输出

### Requirement: browser 层保留
Electron 渲染进程所依赖的 `browser` 层源码 SHALL 完整保留；移除范围仅限 web 形态专属入口与 server 层，不得误删渲染进程运行所需的代码。

#### Scenario: 桌面构建通过
- **WHEN** 执行桌面产品的类型检查与编译
- **THEN** 编译通过，无因误删 browser 层代码导致的缺失模块错误

### Requirement: 远程能力不存在
产品 SHALL 不提供远程开发、远程隧道、远程扩展宿主等能力及对应命令与配置。

#### Scenario: 远程入口不可达
- **WHEN** 用户在命令面板中搜索远程/隧道相关命令
- **THEN** 无匹配结果，设置中不出现远程开发相关配置项
