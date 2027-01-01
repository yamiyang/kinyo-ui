# 在一张画布上组合绘图工具

[English](composition.md) · [安装与配置](https://yamiyang.github.io/motmot/?lang=zh#/docs/ecosystem) · [试用组件](https://yamiyang.github.io/motmot/?lang=zh#/components)

把示例放进浏览器项目的 TypeScript 入口，在页面创建 `body` 后运行。点击任意工具，三个分组里只会有一个实心按钮。拖动底部的分隔条，可以调整「文本」和「批注」的宽度。

```ts
import { createApp, component } from '@kinyo/ui'
import { useRenderNode } from '@kinyo/ui/core'
import { Button, Grid, Splitter, Stack, type Cell } from '@kinyo/ui/layers'

const Palette = component('layer', ({ node, signal }) => {
  const tool = signal('移动')
  const split = signal(40)
  return () => {
    const { width } = node.config
    const renderItem = (name: string, box: Cell) => {
      const { x, y, width, height } = box
      const button = useRenderNode(Button, { key: name, width, height })
      button({
        text: name,
        variant: tool.value === name ? 'solid' : 'outline',
        action: () => { tool.value = name },
      }).paste({ x, y })
    }

    const view = useRenderNode(Stack, { key: 'view', width, height: 44 })
    view({ items: ['移动', '缩放'], weights: [2, 1], renderItem }).paste()

    const draw = useRenderNode(Grid, { key: 'draw', width, height: 96 })
    draw({
      items: ['直线', '箭头', '矩形', '圆形'], columns: 2, renderItem,
    }).paste({ y: 52 })

    const write = useRenderNode(Splitter, { key: 'write', width, height: 44 })
    write({
      items: ['文本', '批注'], value: split.value, min: 25, max: 75, renderItem,
      onChange: (next) => { split.value = next },
    }).paste({ y: 156 })
  }
}, { width: 360, height: 200 })

const canvas = document.body.appendChild(document.createElement('canvas'))
const app = createApp(canvas, { width: 360, height: 200 })
app.render(Palette({}))
```

## 布局和状态如何配合

- 布局组件在绘制时调用 `renderItem(item, box, index)`。给同一层的子组件分配稳定且唯一的 `key`。示例中工具名互不重复，可以直接作为键。如果名称会变，建议用 ID。把单元格宽高传给 `useRenderNode`，局部坐标传给 `.paste()`，像素比由 Kinyo 处理。
- `Stack` 默认横排，按 `weights` 分配剩余空间。将 `direction` 设为 `'column'` 即可竖排。`Grid` 按 `columns` 从左到右排列等宽等高的单元格。两者的 `gap` 默认为 8 个逻辑像素。省略 `renderItem` 时，单元格直接显示名称。
- `Splitter` 的 `value` 是扣除分隔条后左栏所占的百分比。父组件在 `onChange` 中保存新值，再通过 `value` 传回来。分隔条获得焦点后，按左右方向键微调，按 Home 或 End 移到边界。

## 按场景选组件

| 用途 | 组件和常用参数 |
| --- | --- |
| 排版与图标 | `Typography` 自动折行显示 `text`，超出 `maxLines` 时省略。`Icon` 可用内置 `name`，如 `'search'`，也可以传基于 24 × 24 坐标系的 SVG `path`。 |
| 执行操作 | `ButtonGroup` 平铺所有 `options`，点击时调用 `onAction(value)`。`Dropdown` 用 `text` 作为按钮文字，每次选择都调用 `onSelect(value)`。 |
| 切换页面 | `Menu` 接收 `options`、`value` 和 `onChange`，左右方向键会跳过禁用项。以上三个组件的选项都可以是字符串，或包含 `label`、唯一 `value` 和可选 `disabled` 的对象。 |
| 解释与确认 | `Popover` 通过 `text` 按钮展开 `title` 和 `content`。`Popconfirm` 接收 `text`、`title` 和 `onConfirm`。只有明确选择取消才触发 `onCancel`。按 Esc 或点外部只关闭浮层。 |
| 输入建议 | `AutoComplete` 从字符串数组 `options` 中筛选候选项。按上下方向键高亮，按回车选中，依次调用 `onChange` 和可选的 `onSelect`。 |
| 验证码与标签 | `InputOTP` 用数字字符串保留开头的零。输入达到 `length` 指定的位数时调用 `onComplete`，默认 6 位。`InputTag` 接收字符串数组，可用 `maxTags` 限制数量。按回车或逗号添加标签。 |
| 指标卡片 | `Card` 接收 `title`、可选的 `extra` 和 `description`。将默认插槽内的组件放在 `bodyBounds` 范围内。`Statistic` 接收 `title` 和 `value`，可用 `precision` 指定小数位，`trend` 传 `12.5` 显示 +12.5%。 |
| 详情和进度 | `Descriptions` 的 `items` 每项包含 `label` 和 `value`。`Timeline` 每项传 `label`，可选 `time` 和 `status`，状态可用 `'done'`、`'active'` 或 `'pending'`。 |
| 空状态和操作结果 | `Empty` 的 `title` 和 `description` 都可省略。`Result` 需要 `title`，`status` 可用 `'success'`、`'warning'`、`'error'` 或 `'info'`。 |

## 输入与浮层的运行条件

将输入组件 `onChange` 收到的值作为新的 `value` 传回。编辑和浮层交互需要主线程上的 HTML 画布。中文输入法和粘贴由隐藏的原生输入控件处理。浮层使用独立画布，在浏览器视口内定位，单独截取根画布时不会包含浮层。卸载时调用 `app.unmount()`，子组件也会一并释放。

做聊天输入框时，给 `Textarea` 传入 `submitOnEnter: true` 和 `onSubmit(value)`。按 Enter 只发送一次，Shift+Enter 换行，按回车确认输入法候选词不会发送。默认情况下，`Textarea` 按回车换行，单行 `Input` 按回车提交。

用 `onCompositionStart` 和 `onCompositionEnd` 监听输入法合成。其他按键会先触发 `onKeyDown`，可调用 `event.preventDefault()` 接管快捷键。在已挂载的输入组件上调用 `select()` 可聚焦并全选。用 `select(start, end)` 选择指定范围，偏移以 UTF-16 码元计，且不包含结束位置。

## 更多组合方式

- `Container` 通过 `padding` 和 `maxWidth` 限定居中的内容区。将 `renderContent(box)` 收到的坐标和尺寸传给子组件，使用默认插槽时可读取 `contentBounds`。
- `Transfer` 左侧显示候选项，右侧按 `value` 中的键排列。用 `options` 提供唯一的键和名称，接收 `onChange(keys)` 后回填右侧列表。方向键切换焦点，空格勾选，回车移动。
- `Calendar` 接收 `YYYY-MM-DD` 格式的 `value`。翻月只更改浏览位置，选择日期后才触发 `onChange(date)`。`Carousel` 使用从零开始的页码，支持 `renderItem` 放置子组件。
- `Drawer` 用 `trigger`、`title` 和 `text` 创建侧边详情面板。默认从右侧打开。设置 `open` 后通过 `onOpenChange` 回填状态。卸载时销毁实例以释放浮层。
- `Message.show({ text: '已保存', type: 'success' })` 在浏览器中显示短消息，默认 2400 毫秒后关闭。设置 `duration: 0` 后可以点击或调用返回值的 `close()` 关闭。最多同时保留三条。也可以像普通组件一样把 `Message` 画在已有画布内。
