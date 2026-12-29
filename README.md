# muser-ui

将本目录与 muser 并排放置。先在 muser 中执行 `npm ci && npm run build`，再在这里执行相同命令。两者共享同一个运行时。下列调用示例假设已创建画布。

```ts
import { Checkbox } from 'muser-ui';
const box = new Checkbox({ canvas: document.querySelector('canvas')!, width: 20, height: 20 });
const change = (value: boolean) => box.init({ value, onChange: change });
change(false);
```

| 组件 | 主要属性 |
| --- | --- |
| Button | text、action、variant |
| Checkbox、Switch | value、onChange，由调用方写回新值 |
| Link | text、href，支持 HTTP、HTTPS 及邮件链接 |
| Badge | text、color、background |
| Progress | value、max、color，默认最大值为 1 |

各组件接受局部 theme。交互控件支持 disabled。卸载时调用 destroy()。独立 Canvas 控件需要宿主提供键盘和无障碍语义。
