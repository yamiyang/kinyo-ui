# Build a tool palette on one canvas

[简体中文](composition.zh.md) · [Setup](https://yamiyang.github.io/motmot/?lang=en#/docs/ecosystem) · [Try the components](https://yamiyang.github.io/motmot/?lang=en#/components)

Run this in a browser TypeScript entry point after the page body exists. Click any tool. Only the selected button stays filled across the three groups. Drag the bottom divider to resize the last two buttons.

```ts
import { Element, useElement } from 'motmot/core'
import { Button, Grid, Splitter, Stack, type Cell } from 'motmot-ui'

class Palette extends Element {
  state = { tool: 'Move', split: 40 }

  render() {
    return () => {
      const { width } = this.config
      const { tool, split } = this.state

      const renderItem = (name: string, box: Cell) => {
        const { x, y, width, height } = box
        const button = useElement(Button, { key: name, width, height })
        button({
          text: name,
          variant: tool === name ? 'solid' : 'outline',
          action: () => { void this.setState({ tool: name }) },
        }).paste({ x, y })
      }

      const view = useElement(Stack, { key: 'view', width, height: 44 })
      view({ items: ['Move', 'Zoom'], weights: [2, 1], renderItem }).paste()

      const draw = useElement(Grid, { key: 'draw', width, height: 96 })
      draw({
        items: ['Line', 'Arrow', 'Box', 'Circle'], columns: 2, renderItem,
      }).paste({ y: 52 })

      const write = useElement(Splitter, { key: 'write', width, height: 44 })
      write({
        items: ['Text', 'Note'], value: split, min: 25, max: 75, renderItem,
        onChange: (split) => { void this.setState({ split }) },
      }).paste({ y: 156 })
    }
  }
}

const canvas = document.body.appendChild(document.createElement('canvas'))
const palette = new Palette({ canvas, width: 360, height: 200, alpha: true })
palette.init({})
```

## How the layout works

- Each layout calls `renderItem(item, box, index)` during its own paint. Give `useElement` a stable key unique among siblings. The palette uses unique tool names. Use IDs if labels can change. Pass the cell dimensions to the child and its local coordinates to `.paste()`. Motmot handles the pixel ratio.
- `Stack` divides a row by `weights`. Set `direction` to `'column'` for a vertical stack. `Grid` fills each row from left to right using the requested number of `columns`. Both default to an 8-pixel `gap`. Omit `renderItem` to display the item labels.
- `Splitter` divides two panes. Its `value` is the first pane’s percentage after reserving the handle. The parent stores each `onChange` result and passes it back as `value`. Focus the handle and use Left, Right, Home or End to adjust it.

## Choose a control

| Task | Components and props |
| --- | --- |
| Label an action | `Typography` wraps `text` and truncates at `maxLines`. Give `Icon` a built-in `name` such as `'search'` or an SVG `path` in a 24 × 24 view box. |
| Offer commands | `ButtonGroup` shows all `options` and calls `onAction(value)`. `Dropdown` opens from a `text` button and calls `onSelect(value)` on each choice. |
| Navigate | `Menu` takes `options`, `value` and `onChange`. Left and Right skip disabled entries. All three option lists accept strings or objects with `label`, a unique `value` and optional `disabled`. |
| Explain or confirm | `Popover` opens a `title` and `content` from a `text` button. `Popconfirm` takes `text`, `title` and `onConfirm`. Only the Cancel action calls `onCancel`. Escape and outside clicks dismiss the popup. |
| Suggest text | `AutoComplete` filters string `options`. Use Up or Down then Enter to choose. A choice calls `onChange` followed by optional `onSelect`. |
| Collect codes or tags | `InputOTP` keeps a digit string, including leading zeros. `onComplete` fires when an edit fills `length` digits, six by default. `InputTag` takes a string array and optional `maxTags`. Enter or a comma commits a tag. |
| Display a metric | `Card` takes `title`, optional `extra` and `description`. Place default slot children inside `bodyBounds`. `Statistic` takes `title` and `value`. Use `precision` for numbers and `trend` of `12.5` for +12.5%. |
| Show details or progress | `Descriptions` takes `items` with `label` and `value`. `Timeline` items take `label`, optional `time` and a `status` of `'done'`, `'active'` or `'pending'`. |
| Handle an empty view or outcome | `Empty` accepts optional `title` and `description`. `Result` requires `title` and supports `'success'`, `'warning'`, `'error'` or `'info'` as `status`. |

## Input and popup boundaries

Feed each input’s `onChange` result back as `value`. Keep editing and popups on a main-thread HTML canvas. A hidden native field handles IME composition and paste. Popups use a separate canvas positioned within the browser viewport, so a snapshot of the root alone excludes them. Call `palette.destroy()` when unmounting. It also disposes the children.

For a chat composer, pass `submitOnEnter: true` and `onSubmit(value)` to `Textarea`. Enter sends once, Shift+Enter inserts a newline and confirming an IME candidate does not submit. The default `Textarea` inserts newlines. The default single-line `Input` submits on Enter.

Use `onCompositionStart` and `onCompositionEnd` for IME feedback. For other keys, `onKeyDown` runs before built-in actions. Call `event.preventDefault()` to handle a shortcut yourself. On a mounted field, `select()` focuses and selects all text. Pass `select(start, end)` to select a UTF-16 range with an exclusive end.

## More combinations

- `Container` centers its content using `padding` and `maxWidth`. Pass the bounds from `renderContent(box)` to children. The default slot can read `contentBounds`.
- `Transfer` shows available options on the left. The keys in `value` define the right column in order. Supply unique option values and feed `onChange(keys)` back to the control. Use arrows to navigate, Space to check and Enter to transfer.
- `Calendar` takes a `YYYY-MM-DD` value. Browsing months leaves the selection unchanged until you pick a day. `Carousel` uses a zero-based page index and accepts child components through `renderItem`.
- `Drawer` uses `trigger`, `title` and `text` to open a right-hand panel. For controlled use, feed `onOpenChange` back into `open`. Destroy the instance on unmount to release the overlay.
- `Message.show({ text: 'Saved', type: 'success' })` opens a browser notice for 2400 ms by default. Pass `duration: 0` to keep it until a click or the returned handle's `close()`. Up to three notices can appear at once. You can also render `Message` inline as a regular child.
