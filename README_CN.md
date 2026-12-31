# Motmot UI

[English](README.md) · **简体中文**　 [![Canvas CI](https://github.com/yamiyang/motmot-ui/actions/workflows/canvas.yml/badge.svg?branch=master)](https://github.com/yamiyang/motmot-ui/actions/workflows/canvas.yml)

**Motmot UI** 把 66 个组件画在 Canvas 上。从支持中文输入的文本框到可拖动的波形、色谱和磁吸选择器，组件共享同一套主题、焦点与事件。

[官网](https://yamiyang.github.io/motmot/?lang=zh) · [安装](https://yamiyang.github.io/motmot/?lang=zh#/docs/ecosystem) · [文字排版](https://yamiyang.github.io/motmot/?lang=zh#/docs/text) · [组件库](https://yamiyang.github.io/motmot/?lang=zh#/components) · [交互指南](https://yamiyang.github.io/motmot/?lang=zh#/docs/form)

[分类索引](https://yamiyang.github.io/motmot/?lang=zh#/components/overview) · [用布局组件组合工具栏](docs/composition.zh.md)

从 `motmot-ui` 一起导入控件、布局和文字排版。只需算法时，可以单独使用 `motmot-layout` 或 `motmot-text`。两种入口共享相同的实现和文字测量缓存。

```ts
import { Button, layout, layoutText, type LayoutNode, type TextLine } from 'motmot-ui'
```

[![可交互的组件库](docs/controls-zh.png)](https://yamiyang.github.io/motmot/?lang=zh#/components)

[图片和视频](https://yamiyang.github.io/motmot/?lang=zh#/components/media)共用四种适配方式和圆角裁切。试着切换图片比例，再拖动短片的进度条。点击组件名称，可以复制当前参数对应的 TypeScript 代码。[媒体 API 与生命周期](docs/media.zh.md)

[NavigationBar](https://yamiyang.github.io/motmot/?lang=zh#/components/NavigationBar) 与官网顶部导航共用绘制代码。用 `options` 传入标签数组，`value` 指定当前标签，在 `onChange(value)` 中更新选择。根据滚动位置设置 `expanded`，默认值为 `false`。左右方向键可切换选项，开启「减少动态效果」后会跳过过渡。

[基础控件](https://yamiyang.github.io/motmot/?lang=zh#/components/Select) · [Canvas 动效](https://yamiyang.github.io/motmot/?lang=zh#/components/canvas) · [Motmot 生态](https://github.com/yamiyang/motmot/blob/master/README_CN.md)
