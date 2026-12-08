# Design

## Context

动机见 proposal.md；行为契约见 `specs/screenshot-annotation/spec.md`。约束现状：

- 现有 `screenshotTool` contrib（`src/vs/workbench/contrib/screenshotTool/`）只能截取 VS Code 自身窗口（`captureWindow`），其标注 UI（`browser/screenshotAnnotation.ts`）位于 workbench 浏览器层，供聊天附件等 src 内消费方使用，扩展 webview 无法直接引用；`IAppWindowScreenshotService` 也不覆盖"任意桌面区域"。
- 图片写剪贴板链路已存在：`INativeHostService.writeImage`（[native.ts:521](/Users/cheekhan/Documents/GitHub/vscode/src/vs/platform/native/common/native.ts#L521)）→ Electron 主进程 `clipboard.writeImage`；桌面端 `NativeClipboardService.writeImage` 已转调它（[clipboardService.ts:34](/Users/cheekhan/Documents/GitHub/vscode/src/vs/workbench/services/clipboard/electron-browser/clipboardService.ts#L34)）。
- 扩展构建：tsconfig 编译项需列入 [gulpfile.extensions.ts:45](/Users/cheekhan/Documents/GitHub/vscode/build/gulpfile.extensions.ts#L45) 的 `compilations`；webview 打包走 `extensions/esbuild-webview-common.mts`（源目录（如 `preview-src/`）→ `media/`，参照 markdown-language-features）；打包应用从 `.build/extensions/**` 收集内置扩展（gulpfile.vscode.ts:129），无需改 product.json。
- 桌面工作台入口：`screenshotTool/electron-browser/screenshotTool.contribution.ts` 已被 workbench.desktop.main.ts 引入，是注册桌面桥接命令的现成落点。

## Goals / Non-Goals

**Goals:**

- 在 `extensions/notes-screenshot` 内实现完整"框选 → 标注 → 输出"闭环，src 侧只加一个剪贴板桥接命令。
- 标注结果以原图自然分辨率合成，标注坐标不随预览缩放失真。
- 会话资源（临时文件、panel、事件）在 Done/Cancel/关闭时全部释放。

**Non-Goals:**

- 不做贴图置顶、插入 Markdown、滚动长截图、GIF、马赛克/模糊等进阶工具。
- 不做已放置标注的选中/拖动/单独删除（仅撤销/重做整体回退）。
- 不做 Windows/Linux 截取实现（首期只提示暂不支持）。
- 不复活/改造聊天时代的 `IScreenshotToolService` 消费链路。

## Decisions

### D1 截取：扩展宿主直接 spawn 系统 `screencapture`（macOS）

- 方案：扩展命令处理里用 `child_process`（extension host 有完整 Node 能力）执行 `/usr/sbin/screencapture -i -t png <tmpfile>`。系统原生遮罩自带多显示器支持、拖拽选区、空格切窗口模式；Esc/右键退出码非 0。
- 备选：Electron `desktopCapturer` 全屏截图 + 自绘框选遮罩——需要在主进程与渲染进程间搬数据、再叠一层跨窗口遮罩，工作量大且需新 IPC，弃。
- 备选：复用 workbench `screenshotSelection` 遮罩——只能框选 VS Code 窗口内，弃。
- 代价：macOS TCC"屏幕录制"权限记在 Notes 应用（Electron）名下，首用需授权；退出码非 0 或文件为空视为失败/取消（取消静默，权限失败给提示）。

### D2 标注：扩展自有 webview + canvas 矢量模型

- 方案：`WebviewPanel`（编辑区）加载 `webview-src/editor.ts`（esbuild 打包到 `media/editor.js`）。底图以 `data:` URL 传入；状态是**矢量操作列表**（rect/ellipse/arrow/text/crop + 颜色），每次变更整层重绘。预览按视口等比缩放显示，但操作一律存图像自然坐标；Done 时用离屏 canvas 在裁剪范围内按自然分辨率合成 PNG。
- 备选：把捕获图交给 workbench 的 `markUp` API 显示——该 API 依赖聊天时代的 editable attachment 概念且位于 src 层，与"扩展自包含"目标冲突，弃。
- 文本工具：点击位置弹出浮层 `<input>`，提交后固化为操作；字号按图像尺寸比例换算，保证视觉一致。

### D3 桥接命令：`workbench.action.notes.copyImageToClipboard`

- 方案：在 `screenshotTool/electron-browser/` 新增 `notesClipboard.contribution.ts`，用 `CommandsRegistry.registerCommand` 注册一个命令，参数为 PNG `Uint8Array`，实现三行：`VSBuffer.wrap(...)` → Injectable `IClipboardService.writeImage(...)`。由 `screenshotTool.contribution.ts` 调用注册函数。不进命令面板（无菜单/action 注册），仅作为扩展的内部桥。
- 备选：扩展内 `osascript`/`pngpaste` 写剪贴板——依赖外物、额外弹权，弃；新增 IPC——现有 `IClipboardService.writeImage` 已覆盖，无需扩接口，弃。
- 参数经 `executeCommand` 跨进程传递 `Uint8Array`，仅一次拷贝，图片量级（≤~30MB）可接受。

### D4 会话管理：单例面板

- 扩展模块级持有 `currentPanel`；命令触发时若已存在则 `reveal()` 并返回。Done/Cancel/面板关闭统一走 `dispose()` 路径清理。与 spec"单会话约束"一致，也避免多份大图同时驻留。

### D5 临时文件生命周期

- 临时文件放 `os.tmpdir()/notes-screenshot-<n>.png`；**读出字节后立即删除**（早于会话结束，同样满足 spec 的"结束后不残留"且更稳妥）。取消（screencapture 返回非 0）时同样清理。

### D6 保存：`showSaveDialog` + `workspace.fs`

- 默认 URI 目录取 `app.getPath` 等价的扩展侧方案：`os.homedir()/Pictures`，文件名 `Screenshot-yyyyMMdd-HHmmss.png`。用户确认后 `workspace.fs.writeFile` 写 PNG。对话框取消 → 保留剪贴板结果直接关面板；写失败 → 错误提示 + 面板保持。

### D7 权限失败提示

- screencapture 失败且非取消时 `showErrorMessage`，按钮 `Open System Settings` → `env.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture')`。不尝试区分具体错误码（`screencapture` 无稳定错误输出），统一引导。

### D8 快捷键与平台门控

- `contributes.keybindings`：`mac: "cmd+shift+a"`（已核查 src 默认键位无占用）；Windows/Linux 首期不绑定。
- 命令在所有平台注册以保持可发现；`process.platform !== 'darwin'` 时仅 `showInformationMessage` 暂不支持。

### D9 构建接线

- 新扩展按 markdown-language-features 模式：`tsconfig.json`（宿主源码 src/ → out/，`gulp compile-extension:notes-screenshot`）、`esbuild.webview.mts`（`webview-src/` → `media/`）、package.json `scripts` 提供 compile/watch 聚合。`build/gulpfile.extensions.ts` compilations 增加 `extensions/notes-screenshot/tsconfig.json`。

## Risks / Trade-offs

- [TCC 权限对 unsigned 开发版归属不稳定] → 文档说明首次运行需在系统设置授权；失败提示带跳转按钮兜底。
- [Chromium canvas 单边尺寸上限（16384px）] → 5K/6K 单屏远低于上限；超限时合成失败按保存失败路径报错。
- [系统 `screencapture` 在受管企业环境被禁用] → 按 D7 报错，不崩溃。
- [超大截图（多屏拼合）内存峰值] → 单图 ≤ ~40MB 解码后约百 MB 级，可接受；会话单例进一步限制叠加。
- [`Uint8Array` 经 executeCommand 传递依赖序列化支持] → 只传纯类型化数组，不传 Blob/ImageData；实现后桌面冒烟验证。
- [首期无 Windows/Linux] → 已在 spec 明确平台边界，不构成回归。

## Migration Plan

纯新增：部署即用（内置扩展随应用打包）。回滚 = 删除扩展目录、gulpfile.extensions.ts 一行、桥接命令文件及注册调用，无数据迁移。

## Open Questions

（无）
