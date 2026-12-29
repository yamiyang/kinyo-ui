# Muser UI

**English** · [简体中文](README_CN.md)　 [![Canvas CI](https://github.com/yamiyang/muser-ui/actions/workflows/canvas.yml/badge.svg?branch=master)](https://github.com/yamiyang/muser-ui/actions/workflows/canvas.yml)

32 Canvas 2D components for Muser. Open any control below to try it in place, inspect its props and copy a working TypeScript example.

[Website](https://yamiyang.github.io/muser/?lang=en)　·　[Guides](https://yamiyang.github.io/muser/?lang=en#/docs)　·　[Components](https://yamiyang.github.io/muser/?lang=en#/components)　·　[Playground](https://yamiyang.github.io/muser/?lang=en#/examples)

[![Live component catalog](docs/controls-en.png)](https://yamiyang.github.io/muser/?lang=en#/components)

## Component index

| Task | Live examples |
| --- | --- |
| Edit, select, paste and compose text | [Input](https://yamiyang.github.io/muser/?lang=en#/components/Input) · [Textarea](https://yamiyang.github.io/muser/?lang=en#/components/Textarea) |
| Choose one or more values | [Select](https://yamiyang.github.io/muser/?lang=en#/components/Select) · [MultiSelect](https://yamiyang.github.io/muser/?lang=en#/components/MultiSelect) · [RadioGroup](https://yamiyang.github.io/muser/?lang=en#/components/RadioGroup) · [Segmented](https://yamiyang.github.io/muser/?lang=en#/components/Segmented) |
| Adjust a value or choose a color | [Slider](https://yamiyang.github.io/muser/?lang=en#/components/Slider) · [InputNumber](https://yamiyang.github.io/muser/?lang=en#/components/InputNumber) · [Rate](https://yamiyang.github.io/muser/?lang=en#/components/Rate) · [ColorPicker](https://yamiyang.github.io/muser/?lang=en#/components/ColorPicker) |
| Pick a local date or time | [DatePicker](https://yamiyang.github.io/muser/?lang=en#/components/DatePicker) · [TimePicker](https://yamiyang.github.io/muser/?lang=en#/components/TimePicker) |
| Trigger an action or toggle a value | [Button](https://yamiyang.github.io/muser/?lang=en#/components/Button) · [Switch](https://yamiyang.github.io/muser/?lang=en#/components/Switch) · [Checkbox](https://yamiyang.github.io/muser/?lang=en#/components/Checkbox) · [Tag](https://yamiyang.github.io/muser/?lang=en#/components/Tag) · [Link](https://yamiyang.github.io/muser/?lang=en#/components/Link) |
| Navigate a collection or hierarchy | [Tabs](https://yamiyang.github.io/muser/?lang=en#/components/Tabs) · [Steps](https://yamiyang.github.io/muser/?lang=en#/components/Steps) · [Pagination](https://yamiyang.github.io/muser/?lang=en#/components/Pagination) · [Breadcrumb](https://yamiyang.github.io/muser/?lang=en#/components/Breadcrumb) · [Tree](https://yamiyang.github.io/muser/?lang=en#/components/Tree) |
| Show identity, status and details | [Divider](https://yamiyang.github.io/muser/?lang=en#/components/Divider) · [Badge](https://yamiyang.github.io/muser/?lang=en#/components/Badge) · [Avatar](https://yamiyang.github.io/muser/?lang=en#/components/Avatar) · [Progress](https://yamiyang.github.io/muser/?lang=en#/components/Progress) · [Collapse](https://yamiyang.github.io/muser/?lang=en#/components/Collapse) |
| Explain a result or a pending action | [Alert](https://yamiyang.github.io/muser/?lang=en#/components/Alert) · [Dialog](https://yamiyang.github.io/muser/?lang=en#/components/Dialog) · [Tooltip](https://yamiyang.github.io/muser/?lang=en#/components/Tooltip) · [Skeleton](https://yamiyang.github.io/muser/?lang=en#/components/Skeleton) · [Spinner](https://yamiyang.github.io/muser/?lang=en#/components/Spinner) |

## Build locally

This is the **2.0.0-dev.0** source preview. Use Node.js 22 and npm 10. Follow the [workspace setup](https://github.com/yamiyang/muser/blob/master/README.md) to build the three repositories as siblings. From a TypeScript app in the same parent directory, run

```sh
npm install ../muser ../muser-ui
```

## Keep selection in application state

Add `<canvas></canvas>` to your page. The menu sends the stable option value to `onChange`. Render again with that value to update the label.

```ts
import { Select } from 'muser-ui';

const role = new Select({
  canvas: document.querySelector('canvas')!,
  width: 280,
  height: 44,
});

function render(value: string) {
  role.init({
    locale: 'en',
    value,
    placeholder: 'Choose a role',
    options: [
      { label: 'Designer', value: 'design' },
      { label: 'Engineer', value: 'engineering' },
    ],
    onChange: render,
    theme: { accent: '#ef581e' },
  });
}

render('');
```

## Interaction contract

- **Focus** · Tab moves between enabled controls on the same canvas. Use arrows to change selection, Enter to accept and Escape to close. Call `blurUI(canvas)` before replacing a screen and `destroy()` on disposal.
- **Values** · MultiSelect emits an array of strings. DatePicker returns `YYYY-MM-DD`, TimePicker returns `HH:mm`. Steps and Breadcrumb use zero-based indices. Pagination uses one-based page numbers and expects a page count in `total`.
- **Localization** · Set `locale: 'en'` for English calendar headings, placeholders and dialog actions. The default is `'zh-CN'`. Supply application labels yourself. Dialog also accepts `confirmText` and `cancelText`.
- **Input** · A temporary transparent textarea handles composition, selection and paste. Muser draws the caret and text. The `password` flag only masks pixels. Use a native password input for credentials.
- **Host** · Menus and dialogs use a temporary overlay canvas. Interactive controls need a browser main thread. Provide equivalent accessible semantics in the host.

See the [source exports](src/index.ts) and the [integration tests](https://github.com/yamiyang/muser/blob/master/site/verify.mjs).
