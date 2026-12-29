# Muser UI

[English](README.md) · **简体中文**　 [![Canvas CI](https://github.com/yamiyang/muser-ui/actions/workflows/canvas.yml/badge.svg?branch=master)](https://github.com/yamiyang/muser-ui/actions/workflows/canvas.yml)

为 Muser 构建的 38 个 Canvas 2D 组件。点击下表中的任一组件，即可在线操作、查看参数并复制 TypeScript 示例。

[官网](https://yamiyang.github.io/muser/?lang=zh)　·　[开发文档](https://yamiyang.github.io/muser/?lang=zh#/docs)　·　[组件库](https://yamiyang.github.io/muser/?lang=zh#/components)　·　[在线示例](https://yamiyang.github.io/muser/?lang=zh#/examples)

[![可交互的组件库](docs/controls-zh.png)](https://yamiyang.github.io/muser/?lang=zh#/components)

## [基础组件的交互反馈](https://yamiyang.github.io/muser/?lang=zh#/components)

在输入框里打字，按方向键移动光标，再选中一段文字。底边的墨迹会跟随光标，选区两端由画笔标记。展开下拉框，划过几个选项，观察高亮边缘怎样拉伸。移动中的高亮不会改变选项的点击范围。

试试拨动滑块轨道，或快速反向拖动。圆点直接跟手，弦线在身后回落。按钮用点阵响应指针，开关的滑块在移动时拉长，复选框沿笔画打勾。以上效果由基础组件直接绘制，复用现有的 `value` 和事件接口。设置 `motion: false` 或开启系统减少动态效果即可关闭动效。

## [Canvas 动效](https://yamiyang.github.io/muser/?lang=zh#/components/canvas)

连续操作时，动画从当前的位置和速度继续。拖动时控制点跟随指针，网格、波浪和色谱随后收拢。开关、复选框、按钮、进度条、滑块和选项组也使用同一套[动画逻辑](src/motion.ts)。系统开启减少动态效果时直接绘制目标状态。给单个控件设置 `motion: false` 可以关闭过渡，适合虚拟表格中会被复用的单元格。

| 控件 | 操作与数据 |
| --- | --- |
| [WaveSlider](https://yamiyang.github.io/muser/?lang=zh#/components/WaveSlider) | 横向拖动定位，传入 `samples` 可绘制自己的归一化振幅。 |
| [OrbitDial](https://yamiyang.github.io/muser/?lang=zh#/components/OrbitDial) | 沿 270° 圆弧调节数值，使用 `min`、`max`、`step` 设置范围与精度。 |
| [FieldPad](https://yamiyang.github.io/muser/?lang=zh#/components/FieldPad) | 拖动变形网格，同时返回 `{ x, y }`。左上角为原点，两个分量的范围都是 0 到 1。 |
| [SpectrumPicker](https://yamiyang.github.io/muser/?lang=zh#/components/SpectrumPicker) | 滑动选择色相，默认范围为 0 到 360 度。 |
| [LiquidGauge](https://yamiyang.github.io/muser/?lang=zh#/components/LiquidGauge) | 纵向拖动改变液位，读数为当前值占量程的百分比。 |
| [MagneticTabs](https://yamiyang.github.io/muser/?lang=zh#/components/MagneticTabs) | 点按或使用方向键切换，`options` 格式与 Tabs 相同。 |

试试把二维位置连接到画布里的光源。方向键移动 0.01，按住 Shift 时移动 0.1。

```ts
import { FieldPad } from 'muser-ui';

const pad = new FieldPad({
  canvas: document.querySelector('canvas')!,
  width: 290,
  height: 114,
});

function move(value: { x: number; y: number }) {
  pad.init({ value, onChange: move });
  console.log(value.x, value.y);
}

move({ x: 0.4, y: 0.6 });
```

## 组件索引

| 用途 | 在线示例 |
| --- | --- |
| 文字编辑、选区、粘贴和输入法 | [Input](https://yamiyang.github.io/muser/?lang=zh#/components/Input) · [Textarea](https://yamiyang.github.io/muser/?lang=zh#/components/Textarea) |
| 单选、多选和分段切换 | [Select](https://yamiyang.github.io/muser/?lang=zh#/components/Select) · [MultiSelect](https://yamiyang.github.io/muser/?lang=zh#/components/MultiSelect) · [RadioGroup](https://yamiyang.github.io/muser/?lang=zh#/components/RadioGroup) · [Segmented](https://yamiyang.github.io/muser/?lang=zh#/components/Segmented) |
| 数值步进、评分和取色 | [Slider](https://yamiyang.github.io/muser/?lang=zh#/components/Slider) · [InputNumber](https://yamiyang.github.io/muser/?lang=zh#/components/InputNumber) · [Rate](https://yamiyang.github.io/muser/?lang=zh#/components/Rate) · [ColorPicker](https://yamiyang.github.io/muser/?lang=zh#/components/ColorPicker) |
| 选择本地日期或时间 | [DatePicker](https://yamiyang.github.io/muser/?lang=zh#/components/DatePicker) · [TimePicker](https://yamiyang.github.io/muser/?lang=zh#/components/TimePicker) |
| 触发动作或切换状态 | [Button](https://yamiyang.github.io/muser/?lang=zh#/components/Button) · [Switch](https://yamiyang.github.io/muser/?lang=zh#/components/Switch) · [Checkbox](https://yamiyang.github.io/muser/?lang=zh#/components/Checkbox) · [Tag](https://yamiyang.github.io/muser/?lang=zh#/components/Tag) · [Link](https://yamiyang.github.io/muser/?lang=zh#/components/Link) |
| 在集合或层级中导航 | [Tabs](https://yamiyang.github.io/muser/?lang=zh#/components/Tabs) · [Steps](https://yamiyang.github.io/muser/?lang=zh#/components/Steps) · [Pagination](https://yamiyang.github.io/muser/?lang=zh#/components/Pagination) · [Breadcrumb](https://yamiyang.github.io/muser/?lang=zh#/components/Breadcrumb) · [Tree](https://yamiyang.github.io/muser/?lang=zh#/components/Tree) |
| 展示身份、状态和详情 | [Divider](https://yamiyang.github.io/muser/?lang=zh#/components/Divider) · [Badge](https://yamiyang.github.io/muser/?lang=zh#/components/Badge) · [Avatar](https://yamiyang.github.io/muser/?lang=zh#/components/Avatar) · [Progress](https://yamiyang.github.io/muser/?lang=zh#/components/Progress) · [Collapse](https://yamiyang.github.io/muser/?lang=zh#/components/Collapse) |
| 提示结果、确认操作或等待加载 | [Alert](https://yamiyang.github.io/muser/?lang=zh#/components/Alert) · [Dialog](https://yamiyang.github.io/muser/?lang=zh#/components/Dialog) · [Tooltip](https://yamiyang.github.io/muser/?lang=zh#/components/Tooltip) · [Skeleton](https://yamiyang.github.io/muser/?lang=zh#/components/Skeleton) · [Spinner](https://yamiyang.github.io/muser/?lang=zh#/components/Spinner) |

## 本地构建

当前为 **2.0.0-dev.0** 源码预览版。使用 Node.js 22 和 npm 10，先按[工作区说明](https://github.com/yamiyang/muser/blob/master/README_CN.md)构建三个同级仓库。在同级 TypeScript 应用中执行以下命令。

```sh
npm install ../muser ../muser-ui
```

## 让应用管理选中状态

在页面加入 `<canvas></canvas>`。下拉菜单将稳定的选项值传给 `onChange`，应用把新值交回组件，组件就会显示对应的标签。

```ts
import { Select } from 'muser-ui';

const role = new Select({
  canvas: document.querySelector('canvas')!,
  width: 280,
  height: 44,
});

function render(value: string) {
  role.init({
    locale: 'zh-CN',
    value,
    placeholder: '选择岗位',
    options: [
      { label: '设计师', value: 'design' },
      { label: '工程师', value: 'engineering' },
    ],
    onChange: render,
    theme: { accent: '#ef581e' },
  });
}

render('');
```

## 交互约定

- **焦点** · Tab 在同一画布的可用控件之间移动。方向键切换选项，Enter 确认，Escape 关闭。切换页面前调用 `blurUI(canvas)`，卸载时调用 `destroy()`。
- **取值** · MultiSelect 返回字符串数组。DatePicker 返回 `YYYY-MM-DD`，TimePicker 返回 `HH:mm`。Steps 和 Breadcrumb 从 0 开始计数，Pagination 的页码从 1 开始，`total` 表示总页数。
- **语言** · `locale` 默认为 `'zh-CN'`。设为 `'en'` 可切换日历、占位文字和弹窗操作。业务文案由应用提供。Dialog 还可设置 `confirmText` 与 `cancelText`。
- **输入** · 透明 textarea 临时接入输入法、选区和粘贴，文字与光标由画布绘制。`password` 仅遮挡显示，输入凭据请使用原生密码框。
- **宿主** · 菜单和对话框使用临时浮层画布。交互控件需要浏览器主线程，宿主应另行提供等价的无障碍语义。

参阅[导出入口](src/index.ts)与[交互测试](https://github.com/yamiyang/muser/blob/master/site/verify.mjs)。
