# Kinyo 控件库 函数组件迁移指南

Kinyo 的 npm 包统一为 `@kinyo/ui`。升级后用 `component()` 定义组件，同一包提供布局、控件和原生 JSX 运行时。

## 1. 安装

```sh
npm install @kinyo/ui@next
```

`component()` 从 `2.0.0-dev.11` 起按本指南统一使用。要锁定与本指南对应的包，执行 `npm install @kinyo/ui@2.0.0-dev.11`。用 `npm ls @kinyo/ui` 检查解析版本。删除应用中已改用 Kinyo 的旧生态包依赖，并重启开发服务器。

## 2. 更新导入和调用

| 旧用法 | Kinyo |
| --- | --- |
| `mot(setup)` | `component(setup)`。删除旧工厂及其导入 |
| `mot('canvas', setup)`、`mot('layer', setup, options)` | `component('canvas', setup)`、`component('layer', setup, options)` |
| `motmot`、`motmot-ui/native` | 用 `@kinyo/ui` 导入 `createApp`、布局和所有声明式控件 |
| JSX 自动运行时 | 在 tsconfig 设置 `"jsx": "react-jsx"` 及 `"jsxImportSource": "@kinyo/ui"` |
| 底层画布与图层构造器 | `@kinyo/ui/core` 提供 `Brush`、`useRenderNode`。从 `@kinyo/ui/layers` 导入独立图层和 `isInteractive` |
| 控件实例加回调 | 优先用 `<Button onClick={save}>保存</Button>`。输入框、滑块和开关通过 `value` 与 `onChange` 更新 |
| 分开的布局、排版、表格包 | 分别用 `@kinyo/ui/layout`、`@kinyo/ui/text`、`@kinyo/ui/table` |

## 3. 跑通一个受控组件

把下面的例子放到[起步项目](https://yamiyang.github.io/motmot/kinyo-starter.zip)的 `first.tsx`。执行 `npm run check` 和 `npm run build:first`，打开 `index.html`。点击滑块右侧，再点击静音，滑块应回到零。

```tsx
/** @jsxImportSource @kinyo/ui */
import { createApp, component, Row, Button, Slider } from '@kinyo/ui'

const Volume = component(({ signal }) => {
  const level = signal(40)
  return () => (
    <Row height={44} gap={12} alignItems="center">
      <Slider flex={1} value={level.value} min={0} max={100}
        semantics={{ name: 'Volume' }} onChange={v => level.value = v} />
      <Button className="px-4 py-2" onClick={() => level.value = 0}>
        静音
      </Button>
    </Row>
  )
})

const app = createApp(document.querySelector('canvas')!, { width: 320, height: 44 })
app.render(<Volume />)
```

每个 Volume 实例独立创建信号，滑块和按钮共享同一个值。把变化写在事件回调中，渲染函数只读取。列表里用稳定的业务 ID 作 `key`，即使顺序改变，焦点和局部状态也跟随对应实例。

## 4. 自绘控件和资源管理

下面的图层在首次放置时创建实例。点击改变颜色，外部传入的颜色在每次绘制时读取。

```ts
import { component } from '@kinyo/ui'

export const Swatch = component<{ color: string }>('layer', ({ node, props, signal }) => {
  const active = signal(false)
  node.addEventListener('click', () => { active.value = !active.value })
  return brush => {
    const { width, height } = node.config
    brush.rect([0, 0, width, height], { fillStyle: active.value ? props.color : '#ddd' })
  }
}, { width: 48, height: 32 })
```

- 在 setup 中注册 `onMount`、`beforePaint`、`onCleanup`。用 `onMount` 申请外部资源，可返回释放函数。需要让外部资源跟随已提交的属性时用 `beforePaint`。在绘制函数内读取响应式值，避免写信号。
- 已挂载图层滚出视口后仍可保留状态，裁剪不会自动暂停定时器。真正移除时按注册的逆序释放资源。订阅 window、定时器和媒体流需要自己注册释放函数。
- 尺寸由内容决定时提供纯函数 `measureContent`，需要把样式映射为绘制参数时提供 `resolveStyle`。布局会计算显式内边距。
- 普通应用只需调用 `app.render(...)`。需要用画笔逐个摆放子图层时参考[工具栏示例](composition.zh.md)。直接管理画布时，`@kinyo/ui/layers` 的 `Button` 接收 `text` 与 `action`。手动创建的实例用 `init(props)` 初始化后再调用交互方法，结束时调用 `destroy()`。自定义图层可用 `Swatch.surface` 取得构造器。
- 自动化测试中，在信号更新或调用 `invalidate()` 后等待 `await app.flush()` 再断言画面。图片和视频加载要单独等待。页面卸载时调用 `app.unmount()`。

## 5. 升级验收

1. 在 1 倍和 2 倍像素比下核对文本、圆角和点击范围。单独检查弹出层，它可能在独立画布上。
2. 在输入框中用中文输入法确认候选词，再测试回车提交。禁用输入框后应失焦。快速切换路由不应触发旧回调。
3. 重新排序列表、滚出再滚回，检查每行的选择和焦点。真正移除实例后检查监听器、动画和媒体资源是否释放。
