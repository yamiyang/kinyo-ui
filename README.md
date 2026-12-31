# Motmot UI

**English** · [简体中文](README_CN.md)　 [![Canvas CI](https://github.com/yamiyang/motmot-ui/actions/workflows/canvas.yml/badge.svg?branch=master)](https://github.com/yamiyang/motmot-ui/actions/workflows/canvas.yml)

**Motmot UI** brings 66 components to Canvas. Text inputs, waveform sliders, color spectra and magnetic tabs share a theme, focus handling and events.

[Website](https://yamiyang.github.io/motmot/?lang=en) · [Install](https://yamiyang.github.io/motmot/?lang=en#/docs/ecosystem) · [Typography](https://yamiyang.github.io/motmot/?lang=en#/docs/text) · [Components](https://yamiyang.github.io/motmot/?lang=en#/components) · [Interaction guide](https://yamiyang.github.io/motmot/?lang=en#/docs/form)

[Directory](https://yamiyang.github.io/motmot/?lang=en#/components/overview) · [Build a toolbar](docs/composition.md)

Import controls, layout and typography from `motmot-ui`. For standalone use, import `motmot-layout` or `motmot-text` directly. Both paths share the same implementations and text measurement cache.

```ts
import { Button, layout, layoutText, type LayoutNode, type TextLine } from 'motmot-ui'
```

[![Live component catalog](docs/controls-en.png)](https://yamiyang.github.io/motmot/?lang=en#/components)

[Image and Video](https://yamiyang.github.io/motmot/?lang=en#/components/media) share four fit modes and rounded clipping. Try fitting the landscape or scrubbing the film, then open either title to copy the TypeScript example with your settings. [Media API and lifecycle](docs/media.md)

[NavigationBar](https://yamiyang.github.io/motmot/?lang=en#/components/NavigationBar) shares its drawing code with the site header. Pass an array of labels as `options`, the selected label as `value` and update it in `onChange(value)`. Set `expanded` from your scroll position. It defaults to `false`. The left and right arrow keys switch items. Reduced motion skips transitions.

[Select](https://yamiyang.github.io/motmot/?lang=en#/components/Select) · [Canvas motion](https://yamiyang.github.io/motmot/?lang=en#/components/canvas) · [Motmot ecosystem](https://github.com/yamiyang/motmot)
