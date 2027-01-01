# Kinyo Canvas Controls

**English** · [简体中文](README_CN.md)　 [![Canvas CI](https://github.com/yamiyang/motmot-ui/actions/workflows/canvas.yml/badge.svg?branch=master)](https://github.com/yamiyang/motmot-ui/actions/workflows/canvas.yml)

**Kinyo Canvas Controls** brings 66 components to Canvas. Text inputs, waveform sliders, color spectra and magnetic tabs share a theme, focus handling and events.

[Website](https://yamiyang.github.io/motmot/?lang=en) · [Install](https://yamiyang.github.io/motmot/?lang=en#/docs/ecosystem) · [Typography](https://yamiyang.github.io/motmot/?lang=en#/docs/text) · [Components](https://yamiyang.github.io/motmot/?lang=en#/components) · [Interaction guide](https://yamiyang.github.io/motmot/?lang=en#/docs/form)

[Directory](https://yamiyang.github.io/motmot/?lang=en#/components/overview) · [Build a toolbar](docs/composition.md)

## Compose controls with native JSX

Replace `first.tsx` in the [starter](https://yamiyang.github.io/motmot/kinyo-starter.zip) with this example. Drag the slider and press Mute. Each `Volume` instance keeps its own state.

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
        Mute
      </Button>
    </Row>
  )
})

const app = createApp(document.querySelector('canvas')!, { width: 320, height: 44 })
app.render(<Volume />)
```

Import all JSX and TypeScript components directly from `@kinyo/ui`. The `@kinyo/ui/controls` entry exports the same functions. Use `@kinyo/ui` for application imports. For manual canvas placement, import surfaces from `@kinyo/ui/layers`. [Migration guide (Chinese)](docs/migration.zh.md). Call `app.unmount()` when disposing of the application. To build the matching preview from source, run `npm run setup` in the main Kinyo repository.

## Layout and typography helpers

Import controls, layout and typography from `motmot-ui`. For standalone use, import `@kinyo/ui/layout` or `@kinyo/ui/text` directly. Both paths share the same implementations and text measurement cache.

```ts
import { Button, layout, layoutText, type LayoutNode, type TextLine } from '@kinyo/ui/controls'
```

[![Live component catalog](docs/controls-en.png)](https://yamiyang.github.io/motmot/?lang=en#/components)

[Image and Video](https://yamiyang.github.io/motmot/?lang=en#/components/media) share four fit modes and rounded clipping. Try fitting the landscape or scrubbing the film, then open either title to copy the TypeScript example with your settings. [Media API and lifecycle](docs/media.md)

[NavigationBar](https://yamiyang.github.io/motmot/?lang=en#/components/NavigationBar) shares its drawing code with the site header. Pass an array of labels as `options`, the selected label as `value` and update it in `onChange(value)`. Set `expanded` from your scroll position. It defaults to `false`. The left and right arrow keys switch items. Reduced motion skips transitions.

[Select](https://yamiyang.github.io/motmot/?lang=en#/components/Select) · [Canvas motion](https://yamiyang.github.io/motmot/?lang=en#/components/canvas) · [Kinyo ecosystem](https://github.com/yamiyang/motmot)
