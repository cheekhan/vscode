# extension-platform Specification

## Purpose

定义扩展运行时的能力边界：完整保留本地扩展运行、管理与 VSIX 安装链路（自研笔记插件的安装通道），彻底移除扩展市场（gallery）对接。

## Requirements

### Requirement: VSIX 本地安装
用户 SHALL 能够通过扩展视图与命令面板从本地 `.vsix` 文件安装扩展，安装后扩展立即出现在已安装列表中并可激活。

#### Scenario: 安装自研插件
- **WHEN** 用户执行"从 VSIX 安装"并选择一个自研插件的 `.vsix` 文件
- **THEN** 扩展安装成功并出现在已安装列表中，按其激活事件正常激活

### Requirement: 扩展运行时保留
产品 SHALL 保留完整的扩展运行时：extension host 进程、扩展清单解析、激活事件分发，以及编辑器、webview、自定义编辑器（custom editor）、语言特性等核心扩展 API。

#### Scenario: webview 插件运行
- **WHEN** 安装一个声明了 webview 视图的插件（如未来 drawio 插件）并通过命令打开其视图
- **THEN** webview 内容正常加载并与扩展进程正常通信

### Requirement: 无市场对接
产品 SHALL 不提供扩展市场（gallery）的搜索、推荐或在线安装入口；扩展视图不加载任何市场内容。

#### Scenario: 扩展视图无市场内容
- **WHEN** 用户打开扩展视图并输入搜索词
- **THEN** 不出现在线市场搜索结果或推荐区块；产品亦不向任何市场服务发起请求

### Requirement: 扩展管理
用户 SHALL 能够对已安装扩展执行启用、禁用与卸载操作，操作结果在重启后保持。

#### Scenario: 禁用扩展
- **WHEN** 用户禁用一个已安装扩展并重启产品
- **THEN** 该扩展不再激活，重新启用后恢复激活
