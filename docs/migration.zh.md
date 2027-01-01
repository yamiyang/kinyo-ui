# Motmot UI 函数组件迁移指南

这次升级涉及 66 个组件。已经从 `motmot` 导入组件、用 JSX 或函数调用写界面的项目，先同步依赖并跑测试。用过 `motmot-ui/native`、控件构造器或自定义子类的项目，再按下面的表格修改。

## 1. 同步依赖

新项目可以直接下载[配套起步项目](https://yamiyang.github.io/motmot/motmot-starter.zip)。使用源码时，请采用 Node 22.12+ 的 22.x 版本和 npm 10。首次安装运行以下命令。

```sh
git clone --recurse-submodules https://github.com/yamiyang/motmot.git motmot
cd motmot
npm run setup
```

已有源码目录时，先保存主仓库及子模块的本地修改，在主仓库的 master 上执行以下命令。子模块跟随主仓库锁定的提交。

```sh
git pull --ff-only
git submodule update --init --recursive
npm run setup
```

在和 motmot 同级的应用目录下，安装同一套本地构建。使用 React 适配器的项目也要同步安装 `../motmot/packages/motmot-react`。重启开发服务器，清掉旧的预构建缓存。

```sh
npm install ../motmot ../motmot/packages/motmot-layout ../motmot/packages/motmot-text ../motmot/packages/motmot-ui
npm ls motmot motmot-ui
```

检查所有依赖都解析到同一份 Motmot。混装不同提交的运行时可能造成图层无法访问当前绘制上下文。以上步骤使用源码预览版，无需等待 npm 发布。

## 2. 改导入和调用

| 原写法 | 迁移方式 |
| --- | --- |
| 从 `motmot-ui/native` 导入组件 | 改从 `motmot` 导入。旧的导入路径已移除，`motmot-ui` 主入口也导出这些函数。 |
| `new Button(...)` 或 `Control({ component: Button, ... })` | 在组件里写 `<Button onClick={save}>保存</Button>`，纯 TS 用 `Button({ text: '保存', onClick: save })`。 |
| 直接读取或修改控件的值 | `Input`、`Textarea`、`Select`、`Slider` 和 `Switch` 用 `value` 与 `onChange`，开关值为布尔型。输入法确认和表单提交分别用合成事件与 `onSubmit`。 |
| 旧版紧凑控件与布局重名 | 原 `Grid`、`Collapse`、`RadioGroup`、`Dialog`、`Container` 对应 `ItemGrid`、`Disclosure`、`RadioButtons`、`ConfirmDialog`、`PanelContainer`。原来用 `value` 的方框对应 `CheckboxMark`。带标签的 `Checkbox` 使用 `checked` 和 `label`。 |
| `defineControl` 或继承 `Element`、`Interactive`、`Button` | 用 `mot(setup)` 组合现有组件。单纯绘图用 `mot('canvas', setup)`，需要独立缓存和交互的绘制单元用 `mot('layer', setup, options)`。 |
| 在画笔中用 `useElement` 摆放控件 | 从 `motmot/core` 导入 `useRenderNode`，从 `motmot-ui/layers` 导入图层构造器。原 `instanceof Interactive` 改用该入口的 `isInteractive(node)`。 |

## 3. 跑通一个受控组件

把下面的例子放到起步项目的 `first.tsx`。执行 `npm run check` 和 `npm run build:first`，打开 `index.html`。点击滑块右侧，再点击静音，滑块应回到零。

```tsx
/** @jsxImportSource motmot */
import { createApp, mot, Row, Button, Slider } from 'motmot'

const Volume = mot(({ signal }) => {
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
import { mot } from 'motmot'

export const Swatch = mot<{ color: string }>('layer', ({ node, props, signal }) => {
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
- 普通应用只需调用 `app.render(...)`。需要用画笔逐个摆放子图层时参考[工具栏示例](composition.zh.md)。直接管理画布时，`motmot-ui/layers` 的 `Button` 接收 `text` 与 `action`。手动创建的实例用 `init(props)` 初始化后再调用交互方法，结束时调用 `destroy()`。自定义图层可用 `Swatch.surface` 取得构造器。
- 自动化测试中，在信号更新或调用 `invalidate()` 后等待 `await app.flush()` 再断言画面。图片和视频加载要单独等待。页面卸载时调用 `app.unmount()`。

## 5. 升级验收

1. 在 1 倍和 2 倍像素比下核对文本、圆角和点击范围。单独检查弹出层，它可能在独立画布上。
2. 在输入框中用中文输入法确认候选词，再测试回车提交。禁用输入框后应失焦。快速切换路由不应触发旧回调。
3. 重新排序列表、滚出再滚回，检查每行的选择和焦点。真正移除实例后检查监听器、动画和媒体资源是否释放。
