# supported-languages Specification

## Purpose

定义产品内置语法高亮与语言智能的覆盖范围：仅为笔记场景所需的语言（Markdown、JavaScript、TypeScript、Vue 及其组成语法）提供高亮与语言特性，其余语言一律降级为纯文本。

## Requirements

### Requirement: 内置语法高亮范围
产品内置的语法（TextMate grammar）扩展 SHALL 仅覆盖 Markdown、JavaScript、TypeScript、Vue，以及作为上述文件组成部分的 HTML、CSS、JSON 语法；其他语言的语法扩展 SHALL 被移除。

#### Scenario: 打开受支持文件
- **WHEN** 用户打开 `.md`、`.ts`、`.js` 或 `.vue` 文件
- **THEN** 编辑器按对应语言渲染语法高亮，无缺失语法的错误提示

#### Scenario: 语法扩展清单
- **WHEN** 检查 `extensions/` 目录与产品扩展清单
- **THEN** 不存在 Markdown/JS/TS/Vue/HTML/CSS/JSON 及主题、配置辅助之外的任何语言语法扩展（如 python、cpp、java、go、rust、sql、yaml 等）

### Requirement: Vue 文件语法高亮
产品 SHALL 提供内置的 Vue 语法扩展（`vue-basics`），使 `.vue` 文件的模板段、样式段、脚本段分别按 HTML、CSS、JS/TS 语法着色。

#### Scenario: 打开 .vue 单文件组件
- **WHEN** 用户打开一个包含 `<template>`、`<style>`、`<script>` 三段的 `.vue` 文件
- **THEN** 三段内容分别以 HTML、CSS、JS/TS 语法着色，且不出现"未知文件类型"降级提示

### Requirement: 超范围语言降级
打开不在支持范围内的文件类型时，产品 SHALL 以纯文本方式渲染，不加载已移除的语法扩展，且不产生错误或崩溃。

#### Scenario: 打开 Python 文件
- **WHEN** 用户打开一个 `.py` 文件
- **THEN** 内容按纯文本显示，状态栏语言模式为 Plain Text（或最接近的既有模式），产品无异常

### Requirement: Markdown 预览
产品 SHALL 保留内置 Markdown 预览能力（含预览侧刷新与数学公式渲染），作为笔记阅读路径。

#### Scenario: 预览 Markdown 笔记
- **WHEN** 用户对 `.md` 文件执行"打开预览"
- **THEN** 侧边渲染出标题、列表、代码块等元素；包含数学公式时公式正确渲染

### Requirement: JS/TS 语言智能
产品 SHALL 保留 TypeScript 语言服务（`typescript-language-features`），为 `.ts`/`.js` 文件提供诊断、补全与跳转。

#### Scenario: TypeScript 诊断
- **WHEN** 用户在 `.ts` 文件中写入类型错误的表达式
- **THEN** 编辑器出现 TypeScript 语言的诊断提示

### Requirement: HTML/CSS/JSON 语言特性
产品 SHALL 保留 HTML、CSS、JSON 的语言特性扩展，为 Vue 单文件组件的模板/样式段及配置文件编辑提供基础支持。

#### Scenario: Vue 样式段获得 CSS 支持
- **WHEN** 用户在 `.vue` 文件的 `<style>` 段中书写样式
- **THEN** 编辑器提供 CSS 语法着色与基本的 CSS 语言特性（如颜色装饰器）
