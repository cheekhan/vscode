# Tasks

## 1. 扩展骨架与构建接线

- [x] 1.1 创建 `extensions/notes-screenshot/` 骨架：`package.json`（name `notes-screenshot`、main `./out/extension`、contributes.commands `notes.screenshot.capture`、contributes.keybindings mac `cmd+shift+a`）、`tsconfig.json`、`src/extension.ts`（注册命令空实现）、`README.md`（用法 + macOS 屏幕录制权限说明），并把 `extensions/notes-screenshot/tsconfig.json` 加入 `build/gulpfile.extensions.ts` 的 compilations；验证 `npx gulp compile-extension:notes-screenshot` 通过
- [x] 1.2 新增 `esbuild.webview.mts`（引用 `../esbuild-webview-common.mts`，`webview-src/` → `media/`）与 `webview-src/editor.ts` 占位，package.json 增加 `build-ext`/`build-webview`/`compile`/`watch` 脚本；验证 `node ./esbuild.webview.mts` 产出 `media/editor.js`
- [x] 1.3 把 webview 媒体脚本注册进共享构建：`build/lib/extensions.ts` 的 `esbuildMediaScripts` 增加 notes-screenshot 条目并新建 `webview-src/tsconfig.json`（es2024+DOM，供 tsgo 类型检查）；验证 `npx gulp compile-extension-media` 通过且产出 `media/editor.js`

## 2. 剪贴板桥接命令

- [x] 2.1 新增 `src/vs/workbench/contrib/screenshotTool/electron-browser/notesClipboard.contribution.ts`：用 `CommandsRegistry.registerCommand('workbench.action.notes.copyImageToClipboard')` 接收 PNG `Uint8Array` 并转调 `IClipboardService.writeImage`；在 `screenshotTool.contribution.ts` 中调用注册函数；验证 `npx gulp compile` 全量通过（新文件纳入 tsc 类型检查）

## 3. macOS 截取与临时文件

- [x] 3.1 实现 `src/capture.ts`：以参数数组方式 spawn `/usr/sbin/screencapture -i -t png <os.tmpdir() 临时文件>`（不经 shell），退出码 0 且文件非空才返回 PNG 字节；退出码非 0 判定为取消返回 `undefined`，其他异常向上抛；验证：组 6.1 冒烟覆盖"确认框选成功"与"Esc 取消静默"两路径
- [x] 3.2 临时文件生命周期：字节读出后立即删除，取消与异常路径在 finally 中清理；验证：组 6.1 冒烟后 `ls $TMPDIR | grep notes-screenshot` 无残留（实测 clean）

## 4. 标注编辑器 webview

- [x] 4.1 实现 `src/editorPanel.ts`：`WebviewPanel`（编辑区、`enableScripts`、localResourceRoots、单例 `reveal`）、把捕获字节以 `data:` URL 注入 webview、处理 `done`/`cancel` 消息与 `onDidDispose` 清理；验证 `npx gulp compile-extension:notes-screenshot` 通过，组 6.1 冒烟见面板正确显示底图
- [x] 4.2 实现 canvas 标注编辑器（`webview-src/editor.ts` + `media/editor.css`）：比例适配显示、矩形/椭圆/箭头/文本/裁剪工具（矢量操作列表）、撤销/重做、三色固定色板（默认红）、Done/Cancel/Esc；验证：组 6.1 冒烟逐一操作五个工具并撤销/重做
- [x] 4.3 实现合成导出：Done 时按裁剪范围以原图自然分辨率离屏合成 `toBlob` PNG 并回传宿主；验证：组 6.1 冒烟中保存的 PNG 像素尺寸等于裁剪区域自然尺寸（HiDPI 下为物理像素）

## 5. Done 输出流程

- [x] 5.1 实现 Done 处理链：调桥接命令写剪贴板 → `showSaveDialog`（默认 `~/Pictures`、文件名 `Screenshot-yyyyMMdd-HHmmss.png`）→ `workspace.fs.writeFile` → 关面板；剪贴板失败仅提示不阻断保存；保存写失败提示且面板保持打开；取消保存对话框时保留剪贴板并关面板；验证：组 6.1 的 Done/取消保存/保存失败场景
- [x] 5.2 平台门控与权限提示：`process.platform !== 'darwin'` 时仅 `showInformationMessage` 暂不支持；截取失败（非取消）时 `showErrorMessage` 并提供按钮打开 `x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture`；验证：代码审查确认两条分支 + darwin 正常路径冒烟不回归

## 6. 集成验证

- [x] 6.1 启动桌面开发版（`./scripts/code.sh`，隔离 profile）做端到端冒烟并记录结果：⌘⇧A 与命令面板两个入口、框选成功/取消、五工具绘制与撤销重做、Done 后系统剪贴板可粘贴且文件按默认名保存、取消保存仍可粘贴、Esc/Cancel 无输出、会话中重复触发聚焦现有面板、临时文件无残留
- [x] 6.2 静态与规格检查：`npx gulp compile` 全量通过；`npx gulp compile-extension-media` 通过（覆盖 webview-src 的 tsgo 类型检查）；`openspec validate add-screenshot-extension --strict` 通过（注：本分叉已无 eslint，原 lint 步骤以编译+类型检查替代）

## Workflow follow-up

- 评审通过后归档变更（openspec-archive-change），把 delta 同步进主 spec。
