import { component, type LayerSurface } from 'motmot/runtime';
import type { RenderNode } from 'motmot/core';
import { behavior } from './behavior';
import { useInteractive, type Interactive } from './focus';
import { Brush } from 'motmot/core';
import { brushLabel } from 'motmot-text';
import { Styled, theme } from './theme';
import { Drag } from './drag';

/** Logical coordinates inside the layout, suitable for useRenderNode(...).paste(). */
export interface Cell {
  x: number;
  y: number;
  width: number;
  height: number;
}
interface Cells extends Styled {
  items: readonly string[];
  /** Without a renderer each cell displays its own label. */
  renderItem?: (item: string, box: Cell, index: number) => void;
}
export interface StackProps extends Cells {
  direction?: 'row' | 'column';
  gap?: number;
  /** Positive weights split the remaining space. Defaults to equal sizes. */
  weights?: readonly number[];
}
export interface GridProps extends Cells {
  columns: number;
  gap?: number;
}
export interface SplitterProps extends Cells {
  items: readonly [string, string];
  /** First pane size as a percentage of usable width. */
  value: number;
  min?: number;
  max?: number;
  onChange: (percent: number) => void;
}

function cell(b: Brush, ratio: number, props: Cells, index: number, box: Cell) {
  const { x, y, width: w, height: h } = box;
  if (w <= 0 || h <= 0) return;
  const item = props.items[index];
  if (props.renderItem) return props.renderItem(item, box, index);
  const t = theme(props);
  b.circleRect([x, y, w, h, Math.min(7, w / 2, h / 2)], { fillStyle: t.soft });
  if (w > 10 && h >= 14)
    brushLabel(b, ratio, item, [x + w / 2, y + h / 2, w - 10], {
      font: t.font,
      fillStyle: t.accent,
      textAlign: 'center',
      textBaseline: 'middle',
    });
}

function finite(value: number | undefined, fallback: number) {
  return value !== undefined && Number.isFinite(value) ? value : fallback;
}
function gapSize(space: number, count: number, gap?: number) {
  return count <= 1 ? 0 : Math.max(0, Math.min(space / (count - 1), finite(gap, 8)));
}

export const StackLayer = /* @__PURE__ */ component<StackProps>(
  'layer',
  (scope) => {
    const ui = scope.node;
    return (b: Brush) => {
      const { width, height } = ui.config;
      const { items, direction, weights } = ui.props;
      const row = direction !== 'column',
        total = row ? width : height;
      const gap = gapSize(total, items.length, ui.props.gap);
      const remaining = Math.max(0, total - gap * (items.length - 1));
      const sizes = items.map((_, i) => {
        const n = finite(weights?.[i], 1);
        return n > 0 ? n : 1;
      });
      const sum = sizes.reduce((a, v) => a + v, 0);
      let offset = 0;
      sizes.forEach((weight, i) => {
        const size = i === items.length - 1 ? total - offset : remaining * (weight / sum);
        cell(
          b,
          ui.PR,
          ui.props,
          i,
          row ? { x: offset, y: 0, width: size, height } : { x: 0, y: offset, width, height: size }
        );
        offset += size + gap;
      });
    };
  },
  { width: 320, height: 100 }
);
export type Stack = RenderNode<StackProps>;
export const Stack = StackLayer.surface as LayerSurface<Stack>;

export const GridLayer = /* @__PURE__ */ component<GridProps>(
  'layer',
  (scope) => {
    const ui = scope.node;
    return (b: Brush) => {
      const { items, gap } = ui.props;
      if (!items.length) return;
      const columns = Math.max(1, Math.floor(finite(ui.props.columns, 1))),
        rows = Math.ceil(items.length / columns);
      const { width: w, height: h } = ui.config;
      const dx = gapSize(w, columns, gap),
        dy = gapSize(h, rows, gap);
      const width = (w - dx * (columns - 1)) / columns,
        height = (h - dy * (rows - 1)) / rows;
      items.forEach((_, i) =>
        cell(b, ui.PR, ui.props, i, {
          x: (i % columns) * (width + dx),
          y: Math.floor(i / columns) * (height + dy),
          width,
          height,
        })
      );
    };
  },
  { width: 300, height: 140 }
);
export type Grid = RenderNode<GridProps>;
export const Grid = GridLayer.surface as LayerSurface<Grid>;

export const SplitterLayer = /* @__PURE__ */ component<SplitterProps>(
  'layer',
  (scope) => {
    const base = useInteractive(scope);
    const previousKey = base.key.bind(base);
    const drag: Drag = new Drag(base, (x) => ui.acceptsPointer(x));
    const ui = behavior(base, {
      cursor: 'col-resize',
      drag,
      get gap() {
        return Math.min(20, this.config.width);
      },
      clamp(v: number) {
        const min = Math.max(0, Math.min(100, finite(this.props.min, 0)));
        const max = Math.min(100, Math.max(min, finite(this.props.max, 100)));
        return Math.max(min, Math.min(max, finite(v, 50)));
      },
      get left() {
        return ((this.config.width - this.gap) * this.clamp(this.props.value)) / 100;
      },
      acceptsPointer(x: number) {
        return x >= this.left && x <= this.left + this.gap;
      },
      press(x: number, y: number) {
        this.drag.start(x, y);
      },
      change(value: number) {
        const next = this.clamp(value);
        if (!this.props.disabled && next !== this.props.value) this.props.onChange(next);
      },
      activate(x: number) {
        const length = this.config.width - this.gap;
        if (this.drag.active && length > 0) this.change(Math.round((100 * (x - this.gap / 2)) / length));
      },
      key(e: KeyboardEvent) {
        const v = this.clamp(this.props.value);
        const next: Record<string, number> = { Home: 0, End: 100, ArrowLeft: v - 1, ArrowRight: v + 1 };
        if (!Object.prototype.hasOwnProperty.call(next, e.key)) return previousKey(e);
        e.preventDefault();
        this.change(next[e.key]);
      },
    });
    scope.onMount(() => {
      ui.drag.mount();
    });
    scope.onCleanup(() => {
      ui.drag.destroy();
    });
    return (b: Brush) => {
      const { width, height } = ui.config,
        t = theme(ui.props),
        w = ui.left;
      cell(b, ui.PR, ui.props, 0, { x: 0, y: 0, width: w, height });
      cell(b, ui.PR, ui.props, 1, { x: w + ui.gap, y: 0, width: width - w - ui.gap, height });
      const accent = !ui.props.disabled && (ui.drag.active || ui.focused);
      const x = w + ui.gap / 2,
        h = Math.min(28, height);
      b.circleRect([x - 2, (height - h) / 2, 4, h, 2], { fillStyle: accent ? t.accent : t.border });
    };
  },
  { focusable: true, width: 320, height: 180 }
);
export type Splitter = Interactive<SplitterProps>;
export const Splitter = SplitterLayer.surface as LayerSurface<Splitter>;

export interface ContainerProps extends Styled {
  /** Maximum content width after applying padding. Defaults to all available space. */
  maxWidth?: number;
  padding?: number;
  background?: string;
  /** Optional label for simple content. For components, use renderContent or the default slot. */
  text?: string;
  renderContent?: (box: Cell) => void;
}

/** A centered, padded column. Content bounds and child placements use logical pixels. */

export const ContainerLayer = /* @__PURE__ */ component<ContainerProps>(
  'layer',
  (scope) => {
    const ui = behavior(scope.node, {
      get contentBounds(): Cell {
        const { width: w, height: h } = this.config;
        const padding = Math.max(0, finite(this.props.padding, 12));
        const width = Math.max(0, Math.min(w - padding * 2, finite(this.props.maxWidth, w)));
        return {
          x: (w - width) / 2,
          y: Math.min(h / 2, padding),
          width,
          height: Math.max(0, h - 2 * padding),
        };
      },
    });
    return (b: Brush) => {
      const { width: w, height: h } = ui.config,
        { background, text, renderContent } = ui.props;
      if (background) b.rect([0, 0, w, h], { fillStyle: background });
      const bounds = ui.contentBounds,
        { x, y, width, height } = bounds;
      if (!width || !height) return;
      const c = b.ctx;
      c.save();
      try {
        c.beginPath();
        c.rect(x * ui.PR, y * ui.PR, width * ui.PR, height * ui.PR);
        c.clip();
        if (text) {
          const t = theme(ui.props);
          brushLabel(b, ui.PR, text, [w / 2, h / 2, width], {
            font: t.font,
            textAlign: 'center',
            textBaseline: 'middle',
            fillStyle: t.text,
          });
        }
        renderContent?.(bounds);
        ui.slot();
      } finally {
        c.restore();
      }
    };
  },
  { width: 320, height: 180 }
);
export type Container = RenderNode<ContainerProps> & { readonly contentBounds: Cell };
export const Container = ContainerLayer.surface as LayerSurface<Container>;
