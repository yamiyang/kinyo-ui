# muser-ui · Canvas 2D 组件库

在 [Muser 官网](../muser-site/index.html#/components) 中可以直接操作 32 个组件。点击卡片标题进入详情，查看该组件的 TypeScript 示例。源码入口在 [src/index.ts](src/index.ts)。

## 本地运行

使用 Node.js 22 和 npm 10。将本目录与 muser 并排放置。先在 muser 中执行 `npm ci && npm run build`，再在这里执行相同命令。应用安装本地包时应共享同一份 muser 运行时。整套工程也可以在 muser-site 目录用 `npm run setup` 一次安装。

## 输入框和选择器

下面的例子使用两个已存在的画布，分别指定 id 为 name 和 role。父组件负责保留值，收到 onChange 后写回新值。使用同一画布时，可以参考官网 [main.ts](../muser-site/src/main.ts) 中的 useElement 和 paste。

```ts
import { Input, Select } from 'muser-ui';

const nameField = new Input({
  canvas: document.querySelector<HTMLCanvasElement>('#name')!,
  width: 280, height: 44,
});
function setName(value: string) {
  nameField.init({ value, placeholder: '姓名', maxLength: 30, onChange: setName });
}
setName('');

const roleField = new Select({
  canvas: document.querySelector<HTMLCanvasElement>('#role')!,
  width: 280, height: 44,
});
function setRole(value: string) {
  roleField.init({
    value,
    options: [{ label: '设计', value: 'design' }, { label: '开发', value: 'dev' }],
    placeholder: '请选择岗位',
    onChange: setRole,
  });
}
setRole('');
```

## 组件索引

| 组件 | 主要属性或约定 |
| --- | --- |
| Input、Textarea | value、onChange、label、placeholder、maxLength、readOnly、error。单行支持 onSubmit |
| Select、MultiSelect | options 可为字符串或带 label、value、disabled 的对象。多选使用字符串数组 |
| RadioGroup、Segmented、Tabs | options、value、onChange |
| DatePicker、TimePicker | 日期使用 YYYY-MM-DD，时间使用 HH:mm。minuteStep 默认 30 |
| InputNumber、Slider、Rate | 数字步进器、滑块和评分。支持 value、min、max、step、onChange |
| ColorPicker | colors、value、onChange |
| Switch、Checkbox、Tag | 布尔值 value、onChange，Tag 另传 text |
| Button、Link | text。按钮传 action 和可选的 variant，链接传 href |
| Breadcrumb、Steps | items、value、onChange，值为从 0 开始的下标 |
| Pagination | total 为总页数，value 为从 1 开始的页码 |
| Tree | items 节点包含 id、label 和可选的 children，选择后返回 id |
| Collapse | title、text、open、onChange |
| Avatar、Divider、Badge | text。Badge 可设置 color 和 background |
| Progress、Skeleton、Spinner | Progress 使用 value 和 max，Skeleton 可指定 rows，Spinner 根据减少动态效果偏好停止动画 |
| Alert、Tooltip | text。Alert 可指定 type，Tooltip 使用 tip |
| Dialog | trigger、title、text、confirmText、onConfirm、onCancel |

各组件可局部覆盖 theme。交互控件支持 disabled。Tab 在当前画布内切换焦点，选择器支持方向键、Enter 和 Escape。使用 `blurUI(canvas)` 主动清除焦点，卸载根组件时调用 `destroy()`。

输入法、粘贴、选区编辑和软键盘使用临时透明 textarea。password 仅用于遮挡画布上的字符，不提供原生密码字段的保护。菜单和对话框额外挂载一层 Canvas，关闭时释放。交互部分需要浏览器主线程。宿主仍需为读屏用户提供等价的语义和操作方式。
