# Muser UI 组件对照表

[English](coverage.md) · [分类索引](https://yamiyang.github.io/muser/?lang=zh#/components/overview) · [交互预览](https://yamiyang.github.io/muser/?lang=zh#/components) · [如何嵌套组件](composition.zh.md)

## 四个参照项目

| 项目 | 目录怎么组织 | 典型能力 | Muser UI 的做法 |
| --- | --- | --- | --- |
| [Ant Design](https://ant.design/components/overview/) · [GitHub](https://github.com/ant-design/ant-design) | 按通用、布局、导航、数据录入、数据展示、反馈等用途分组 | 从分栏和级联选择，到描述列表、时间线、气泡确认 | 把同一任务的组件放在一起。分类标题打开整组可操作示例 |
| [Material UI](https://mui.com/material-ui/all-components/) · [GitHub](https://github.com/mui/material-ui) | 区分输入、展示、反馈、容器、导航、布局和工具，把复杂数据组件放到 MUI X | 堆叠、网格、卡片、折叠容器，以及独立的数据网格和图表 | UI 包提供常用布局容器，虚拟表格、文本排版和通用布局算法各有自己的包 |
| [Element Plus](https://element-plus.org/en-US/component/overview.html) · [GitHub](https://github.com/element-plus/element-plus) | 基础、配置、表单、数据、导航、反馈等分组，表单和大数据控件拆得细 | 标签输入、验证码、穿梭框、虚拟化选择器和树 | 分开提供自动补全、验证码和标签输入。大数据选择器还需独立验证 |
| [shadcn/ui](https://ui.shadcn.com/docs/components) · [GitHub](https://github.com/shadcn-ui/ui) | 按组件名查找，复杂示例、图表等另有入口 | 命令面板、侧边栏、组合框、抽屉和按钮组 | 分类内按导出名称排序。同屏展示中文名和 API 名，详情可复制 TypeScript |

星标仅用于挑选参照项目。各库对组件、变体、工具函数和扩展包的划分不同。这里按开发任务对照，名称相近不代表行为或无障碍支持完全相同。

## 已上线的 60 个组件

下表每项对应一个公开、可实例化的组件和一份独立演示。中英文版本、皮肤、变体、抽象基类、工具函数和独立包不重复计数。

| 分类 | 已有组件 | 仍有差距的常见场景 |
| --- | --- | --- |
| [基础 · 5](https://yamiyang.github.io/muser/?lang=zh#/components/basic) | Button、ButtonGroup、Icon、Link、Typography | 悬浮操作按钮、成套图标资源 |
| [布局 · 4](https://yamiyang.github.io/muser/?lang=zh#/components/layout) | Divider、Grid、Splitter、Stack | 响应式断点、跨行跨列、瀑布流、应用外壳 |
| [导航 · 8](https://yamiyang.github.io/muser/?lang=zh#/components/navigation) | Breadcrumb、Dropdown、Menu、NavigationBar、Pagination、Segmented、Steps、Tabs | 多级菜单、侧边栏、锚点、命令面板 |
| [表单 · 16](https://yamiyang.github.io/muser/?lang=zh#/components/forms) | AutoComplete、Checkbox、ColorPicker、DatePicker、Input、InputNumber、InputOTP、InputTag、MultiSelect、RadioGroup、Rate、Select、Slider、Switch、Textarea、TimePicker | 跨字段校验、文件上传、级联和树选择、日期范围、穿梭框 |
| [展示 · 11](https://yamiyang.github.io/muser/?lang=zh#/components/data) | Avatar、Badge、Card、Collapse、Descriptions、Empty、Popover、Statistic、Tag、Timeline、Tree | 虚拟列表和树、日历、轮播、二维码 |
| [反馈 · 8](https://yamiyang.github.io/muser/?lang=zh#/components/feedback) | Alert、Dialog、Popconfirm、Progress、Result、Skeleton、Spinner、Tooltip | 抽屉、全局短消息、通知队列、引导流程 |
| [媒体 · 2](https://yamiyang.github.io/muser/?lang=zh#/components/media) | Image、Video | 图片预览组、字幕 |
| [Canvas 动效 · 6](https://yamiyang.github.io/muser/?lang=zh#/components/canvas) | FieldPad、LiquidGauge、MagneticTabs、OrbitDial、SpectrumPicker、WaveSlider | 保留独立入口，方便试用二维取值、旋钮和波形等交互 |

[虚拟表格](https://yamiyang.github.io/muser/?lang=zh#/examples/table)属于 muser-table。[文字排版](https://yamiyang.github.io/muser/?lang=zh#/docs/text)由 muser-text 提供。[弹性布局](https://github.com/yamiyang/muser-layout)由 muser-layout 提供。官网索引可以搜索这些包。

## 从熟悉的名字开始

在索引或预览页按 Ctrl / ⌘ + K。输入 Modal、Accordion、Combobox、Chip、Spin 或 Space，可以找到相近的组件。部分对应关系有使用限制。

| 常用叫法 | 对应入口 | 选择时注意 |
| --- | --- | --- |
| Modal、Dialog | [Dialog](https://yamiyang.github.io/muser/?lang=zh#/components/Dialog) | 供简单确认使用。需要靠近按钮确认时用 Popconfirm |
| Accordion、Collapse | [Collapse](https://yamiyang.github.io/muser/?lang=zh#/components/Collapse) | 一个面板控制一次展开。多个面板的互斥由父组件管理 |
| Combobox、Autocomplete | [AutoComplete](https://yamiyang.github.io/muser/?lang=zh#/components/AutoComplete) | 允许自由输入，候选来自字符串数组。限制为固定值时用 Select |
| Chip、Tag | [Tag](https://yamiyang.github.io/muser/?lang=zh#/components/Tag) | 切换单个标签的选择状态。录入一组标签时用 InputTag |
| Space、Stack | [Stack](https://yamiyang.github.io/muser/?lang=zh#/components/Stack) | 单行或单列按权重分配可用空间。用 renderItem 放置子组件 |
| Spin、Loading | [Spinner](https://yamiyang.github.io/muser/?lang=zh#/components/Spinner) | 表示等待。进度已知时用 Progress |

## 后续优先级建议

1. **先把表单做成完整流程。** Form 和 FormItem 统一校验、重置、错误定位与失焦行为，再接入 Upload、Cascader 和 TreeSelect。测试旧异步结果不能覆盖新值，卸载后的回调不能提交。
2. **再统一浮层和键盘行为。** Drawer、Message、Notification 需要共用弹层次序、焦点恢复和滚动管理。补测嵌套弹层关闭、触屏返回和读屏语义。
3. **为大数据建立可复现的测试。** 虚拟列表、树和选择器需要同时验证首屏、连续滚动、键盘跳转和更新后选择是否稳定。

Canvas 绘制控件，浏览器原生输入节点负责输入法和粘贴。弹层使用单独画布。键盘交互有自动测试，完整读屏语义和真机短信自动填充仍需验证。
