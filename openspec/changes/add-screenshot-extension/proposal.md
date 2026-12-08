# Proposal

## Why

笔记场景中经常需要把屏幕上的任意内容快速截取、圈注后粘进笔记或发给他人。产品里现存的 `screenshotTool` 只能截取 VS Code 自身窗口，且其消费方（聊天附件、Issue 报告器）已随精简删除而消失；macOS 系统截图又不带标注。需要一套微信截图式的“框选 → 标注 → 复制/保存”闭环，作为内置扩展放进 `extensions/`，同时作为硬分叉后自研插件通道的第一个真实用例。

## What Changes

- 新增内置扩展 `extensions/notes-screenshot`（macOS 优先；Windows/Linux 首期仅提示暂不支持）：
  - 命令“Screenshot & Annotate”（`notes.screenshot.capture`），默认快捷键 ⌘⇧A（Windows/Linux 预留 ⌃⇧A）。
  - 截取：macOS 调用系统 `/usr/sbin/screencapture -i -t png` 交互式框选（原生遮罩、支持多显示器；取消则静默结束）。
  - 标注：扩展自绘 webview 编辑器（占满编辑区），最小工具集：矩形、椭圆、箭头、文本、裁剪、撤销/重做；Done/Cancel 与 Esc 结束。
  - 输出：Done 后 PNG 同时写入系统剪贴板并弹出保存对话框（默认 `Pictures/`，时间戳文件名）落盘 `.png`；Cancel/Esc 丢弃。
- 新增极小工作台桥接命令 `workbench.action.notes.copyImageToClipboard`：注册在既有 `screenshotTool` 的 electron-browser contribution，转调 `IClipboardService.writeImage`（桌面端最终落到 Electron 主进程剪贴板），供扩展把 PNG 字节写入系统剪贴板。
- 构建接线：`build/gulpfile.extensions.ts` 增加该扩展的 tsconfig 编译项；webview 用仓库共享的 `esbuild-common.mts` 打包。
- 权限失败处理：macOS 缺少“屏幕录制”权限导致截取失败时，给出可操作提示（打开系统设置）。
- 无破坏性变更：不改动既有命令、快捷键与设置。

## Capabilities

### New Capabilities

- `screenshot-annotation`: 桌面区域截图、最小标注编辑、剪贴板与文件双输出、快捷键入口、平台边界与失败提示。

### Modified Capabilities

<!-- 无：现有 feature-surface 的“截图工具基础能力保留”不受影响，本变更只新增能力。 -->

## Impact

- 新增 `extensions/notes-screenshot/**`：package.json、扩展宿主源码、webview 源码（canvas 标注编辑器）、esbuild 脚本、tsconfig、媒体样式。
- 修改 `build/gulpfile.extensions.ts`（编译清单加一行）。
- 修改 `src/vs/workbench/contrib/screenshotTool/electron-browser/screenshotTool.contribution.ts`（注册桥接命令，实现放独立新文件）。
- 无新增 npm 依赖；无原生代码与打包器改动；扩展仅使用稳定 vscode API（commands、window、workspace.fs、env.openExternal）。
