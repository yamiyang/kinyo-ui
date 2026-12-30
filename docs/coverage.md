# Muser UI component coverage

[简体中文](coverage.zh.md) · [Directory](https://yamiyang.github.io/muser/?lang=en#/components/overview) · [Live previews](https://yamiyang.github.io/muser/?lang=en#/components) · [Composing controls](composition.md)

## Reference libraries

| Library | How developers browse | Muser UI decision |
| --- | --- | --- |
| [Ant Design](https://ant.design/components/overview/) · [GitHub](https://github.com/ant-design/ant-design) | Groups controls by task, from layout and navigation to entry, display and feedback | Each group opens a live gallery with its own URL |
| [Material UI](https://mui.com/material-ui/all-components/) · [GitHub](https://github.com/mui/material-ui) | Separates surfaces and layout from inputs, with advanced data widgets in MUI X | Keep table virtualization, text measurement and flex layout in companion packages |
| [Element Plus](https://element-plus.org/en-US/component/overview.html) · [GitHub](https://github.com/element-plus/element-plus) | Distinguishes specialized inputs and virtualized data controls | Give completion, one-time codes and tag editing dedicated components |
| [shadcn/ui](https://ui.shadcn.com/docs/components) · [GitHub](https://github.com/shadcn-ui/ui) | An alphabetical index links to individual examples | Sort by export name within a group, search in two languages and copy TypeScript from each detail page |

## 60 published components

Each concrete export has one demo. Variants, translations, abstract bases, utility functions and companion packages are excluded. Similar names indicate related tasks. Interaction details and accessibility support vary.

| Group | Components | Examples of remaining work |
| --- | --- | --- |
| [Basics · 5](https://yamiyang.github.io/muser/?lang=en#/components/basic) | Button, ButtonGroup, Icon, Link, Typography | Floating actions, a larger icon collection |
| [Layout · 4](https://yamiyang.github.io/muser/?lang=en#/components/layout) | Divider, Grid, Splitter, Stack | Responsive breakpoints, spanning cells, masonry and app shells |
| [Navigation · 8](https://yamiyang.github.io/muser/?lang=en#/components/navigation) | Breadcrumb, Dropdown, Menu, NavigationBar, Pagination, Segmented, Steps, Tabs | Nested menus, sidebars, section anchors and command palettes |
| [Forms · 16](https://yamiyang.github.io/muser/?lang=en#/components/forms) | AutoComplete, Checkbox, ColorPicker, DatePicker, Input, InputNumber, InputOTP, InputTag, MultiSelect, RadioGroup, Rate, Select, Slider, Switch, Textarea, TimePicker | Cross-field validation, uploads, cascaded selection, tree selection, date ranges and transfer lists |
| [Display · 11](https://yamiyang.github.io/muser/?lang=en#/components/data) | Avatar, Badge, Card, Collapse, Descriptions, Empty, Popover, Statistic, Tag, Timeline, Tree | Virtual lists and trees, calendars, carousels and QR codes |
| [Feedback · 8](https://yamiyang.github.io/muser/?lang=en#/components/feedback) | Alert, Dialog, Popconfirm, Progress, Result, Skeleton, Spinner, Tooltip | Drawers, transient messages, notification queues and guided tours |
| [Media · 2](https://yamiyang.github.io/muser/?lang=en#/components/media) | Image, Video | Image galleries and video captions |
| [Canvas Motion · 6](https://yamiyang.github.io/muser/?lang=en#/components/canvas) | FieldPad, LiquidGauge, MagneticTabs, OrbitDial, SpectrumPicker, WaveSlider | A separate collection for spatial input, dials and waveform interaction |

The directory also links to the [virtual table](https://yamiyang.github.io/muser/?lang=en#/examples/table), [text layout](https://yamiyang.github.io/muser/?lang=en#/docs/text) and [flex layout engine](https://github.com/yamiyang/muser-layout).

## Finding a familiar name

Press Ctrl / ⌘ + K in the directory or gallery. Search Modal for Dialog, Accordion for Collapse, Combobox for AutoComplete, Chip for Tag, Space for Stack or Spin for Spinner. Dialog handles confirmation, Collapse controls a single panel and AutoComplete accepts free text. Use Select for a fixed set of choices.

## Suggested priorities

1. Coordinate form validation, reset, error focus and uploads. Test out-of-order validation results and destruction during async work.
2. Share focus restoration and overlay ordering across drawers and notifications. Check nested overlays, touch dismissal and screen reader support.
3. Measure first paint and sustained scrolling on large virtual lists, trees and selectors. Check keyboard navigation and selection after data changes.

Browser input elements handle composition and paste. Popups use a separate canvas. Full screen reader semantics and SMS autofill on physical devices still need verification.
