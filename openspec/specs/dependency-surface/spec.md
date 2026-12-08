# dependency-surface Specification

## Purpose

定义本产品允许携带的依赖集合：每一项依赖都必须能追溯到存活代码的实际引用，为已移除能力服务的依赖不得继续存在于清单与安装产物中。

## Requirements

### Requirement: 依赖可追溯到存活代码

产品清单（运行时与构建期）中的每个依赖条目 SHALL 能被追溯到存活代码路径的实际引用；仅服务于已移除能力的依赖 MUST 不出现在 `package.json` 与安装后的依赖树中。

#### Scenario: 已移除能力的 SDK 不在依赖树

- **WHEN** 在仓库根完成依赖安装并检查依赖树
- **THEN** 不存在 AI 代理 SDK（codex、claude-agent-sdk、copilot-sdk）、语音本地推理 SDK 或远程隧道 SDK 的条目

#### Scenario: 存活功能的依赖仍被保留

- **WHEN** 检查依赖树中支撑已保留功能的条目
- **THEN** Markdown 预览所需的图表与公式渲染依赖、全文搜索所需的检索引擎依赖、语言检测依赖依然存在

### Requirement: 依赖裁剪不改变功能面

移除依赖 SHALL 不改变已确立的产品功能面；受影响范围内的语言智能、Markdown 预览与扩展安装行为 MUST 与裁剪前一致。

#### Scenario: Markdown 预览能力不受影响

- **WHEN** 用户在依赖裁剪后的构建中打开含公式与图表代码块的 Markdown 文件并启动预览
- **THEN** 公式与图表正常渲染，无缺失模块报错

#### Scenario: 既有验证结果无回退

- **WHEN** 在依赖裁剪后的仓库执行类型检查与单元/扩展测试
- **THEN** 不出现由依赖缺失导致的新增失败

### Requirement: 依赖清单与锁文件同步

依赖集合的变更 SHALL 与 `pnpm-lock.yaml` 保持一致，安装 MUST 能在冻结锁文件的严格模式下成功完成。

#### Scenario: 干净环境安装

- **WHEN** 在全新环境以冻结锁文件方式安装依赖
- **THEN** 安装成功且不产生锁文件改写或解析冲突
