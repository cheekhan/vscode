# screenshot-annotation Specification

## Purpose

为笔记工作流提供从桌面截取任意区域、就地做最小标注、并把结果一键送进系统剪贴板或保存为图片文件的完整能力。

## Requirements

### Requirement: 截图命令入口

产品 SHALL 提供命令 "Screenshot & Annotate"（标识符 `notes.screenshot.capture` 为稳定契约），可在命令面板检索；macOS 默认绑定 ⌘⇧A，用户可在键盘快捷方式设置中改绑。

#### Scenario: 命令面板可检索

- **WHEN** 用户打开命令面板并输入 "Screenshot"
- **THEN** 出现 "Screenshot & Annotate" 命令

#### Scenario: 默认快捷键触发

- **WHEN** macOS 桌面端按下 ⌘⇧A
- **THEN** 触发与命令入口完全相同的截图流程

### Requirement: macOS 系统框选

在 macOS 桌面端，触发命令后 SHALL 进入系统级交互式截屏框选，覆盖所有显示器，支持拖拽选区与点选窗口。用户在系统框选中取消时 SHALL 不产生任何后续动作。

#### Scenario: 框选确认

- **WHEN** 用户拖拽选定屏幕区域并确认
- **THEN** 标注编辑器打开，底图正是该区域的内容，像素尺寸与原始截取一致（含 HiDPI 缩放）

#### Scenario: 取消框选

- **WHEN** 用户在系统框选中按 Esc 或右键取消
- **THEN** 不打开编辑器、无任何输出、不显示错误提示

### Requirement: 标注编辑器与最小工具集

编辑器 SHALL 为占满编辑区的独立面板，提供矩形、椭圆、箭头、文本、裁剪五种工具及撤销/重做，并提供不少于三种颜色的固定色板（默认红色）；Done 与 Cancel 常驻可见。

#### Scenario: 绘制图形标注

- **WHEN** 用户选择矩形、椭圆或箭头工具并在图上拖拽
- **THEN** 对应图形以当前颜色叠加显示在底图上

#### Scenario: 添加文本标注

- **WHEN** 用户选择文本工具并点击画布位置
- **THEN** 可在该位置输入文字并以当前颜色显示

#### Scenario: 裁剪输出范围

- **WHEN** 用户用裁剪工具确定一个范围
- **THEN** Done 输出的图片仅包含该范围内的内容（含范围内的标注）

#### Scenario: 撤销与重做

- **WHEN** 用户执行撤销或重做
- **THEN** 标注与裁剪按操作顺序精确回退或重放

#### Scenario: 取消会话

- **WHEN** 用户点击 Cancel 或按 Esc
- **THEN** 编辑器关闭，且不产生剪贴板或文件输出

### Requirement: 输出到剪贴板

点击 Done 确认后 SHALL 将底图与标注（及裁剪）合成后的 PNG 写入系统剪贴板，使其他应用可直接粘贴该图片。

#### Scenario: 完成后可粘贴

- **WHEN** 用户完成一次截图标注并点击 Done
- **THEN** 在任意支持图片粘贴的应用中粘贴，得到合成后的图片

#### Scenario: 剪贴板写入失败

- **WHEN** 写入系统剪贴板失败
- **THEN** 显示错误提示，且不阻止随后的保存文件流程

### Requirement: 保存为文件

点击 Done 确认后 SHALL 弹出保存对话框，默认目录为系统图片目录，默认文件名为 `Screenshot-<yyyyMMdd>-<HHmmss>.png`；用户确认后 SHALL 在该路径写入 PNG 文件。

#### Scenario: 确认保存

- **WHEN** Done 后在保存对话框中确认路径
- **THEN** 该路径生成 PNG 文件，内容与写入剪贴板的图片一致

#### Scenario: 取消保存

- **WHEN** Done 后在保存对话框中取消
- **THEN** 不写文件，剪贴板内容保持，编辑器关闭

#### Scenario: 保存失败

- **WHEN** 写入文件失败
- **THEN** 显示错误提示，编辑器保持打开，用户可重试或仅依赖剪贴板

### Requirement: 单会话约束

同一时刻 SHALL 最多存在一个标注会话；会话进行中再次触发命令时 SHALL 聚焦现有编辑器，而不是发起新的框选。

#### Scenario: 会话进行中重复触发

- **WHEN** 标注编辑器已打开时再次执行截图命令或按 ⌘⇧A
- **THEN** 现有编辑器获得焦点，不出现新的系统框选

### Requirement: 平台边界

在 macOS 之外的桌面平台，执行该命令 SHALL 显示 "暂不支持" 的信息提示，且不进入框选、不打开编辑器。

#### Scenario: Windows 或 Linux 上触发

- **WHEN** 在 Windows 或 Linux 桌面端执行截图命令
- **THEN** 显示暂不支持的信息提示，无框选与编辑器

### Requirement: 权限与截取失败提示

macOS 缺少"屏幕录制"权限或系统截屏失败时，SHALL 显示错误提示，并提供打开系统设置对应面板的操作入口；此时不得打开编辑器。

#### Scenario: 无屏幕录制权限

- **WHEN** 系统截屏因权限或错误未能产出图像
- **THEN** 显示错误提示与打开系统设置的按钮，编辑器不打开

### Requirement: 临时数据清理

截取过程产生的临时文件，在会话结束（Done、Cancel 或关闭面板）后 SHALL 被删除，不在系统临时目录长期残留。

#### Scenario: 会话结束清理

- **WHEN** 任一标注会话结束
- **THEN** 对应的截屏临时文件已被删除
