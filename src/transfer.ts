import { component, type LayerSurface } from 'motmot/runtime';

import { behavior } from './behavior';
import { useInteractive, type Interactive } from './focus';
import type { Brush } from 'motmot/core';
import { drawText, metrics } from 'motmot-text';
import { option, type Option } from './choice';

import { type Styled, type Theme, theme } from './theme';
import { Drag } from './drag';

export interface TransferProps extends Styled {
  options: readonly Option[];
  /** Keys on the right, in display order. */
  value: readonly string[];
  onChange: (values: string[]) => void;
}

type Item = ReturnType<typeof option>;
type Side = 0 | 1;
type Context = CanvasRenderingContext2D;
const sides = [0, 1] as const;
const row = 34;
const top = 38;
const button = 30;
const compact = {
  en: new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 0 }),
  'zh-CN': new Intl.NumberFormat('zh-CN', { notation: 'compact', maximumFractionDigits: 0 }),
};

function find(items: Item[], index: number, direction: number) {
  for (let i = index; i >= 0 && i < items.length; i += direction) if (!items[i].disabled) return i;
  return -1;
}

class Pane {
  items: Item[] = [];
  checked = new Set<string>();
  enabled = 0;
  focus = -1;
  offset = 0;

  replace(items: Item[]) {
    const previous = this.items[this.focus]?.value;
    const retained = new Set<string>();
    let focus = -1;
    this.enabled = 0;
    items.forEach(({ value, disabled }, i) => {
      if (disabled) return;
      this.enabled++;
      if (value === previous) focus = i;
      if (this.checked.has(value)) retained.add(value);
    });
    if (focus < 0) {
      const i = Math.max(0, Math.min(items.length - 1, this.focus));
      focus = find(items, i, 1);
      if (focus < 0) focus = find(items, i - 1, -1);
    }
    this.items = items;
    this.checked = retained;
    this.focus = focus;
  }

  toggle(i: number) {
    const item = this.items[i];
    if (!item || item.disabled) return;
    this.focus = i;
    if (!this.checked.delete(item.value)) this.checked.add(item.value);
  }

  toggleAll() {
    if (this.checked.size === this.enabled) this.checked.clear();
    else for (const item of this.items) if (!item.disabled) this.checked.add(item.value);
  }

  scroll(to: number, height: number) {
    const before = this.offset;
    this.offset = Math.max(0, Math.min(to, this.items.length * row - height));
    return before !== this.offset;
  }

  reveal(height: number) {
    const y = this.focus * row;
    this.scroll(Math.min(y, Math.max(this.offset, y + row - height)), height);
  }
}

interface TransferTarget {
  key: string;
  pane?: string;
  name: string;
  checked?: boolean;
  disabled?: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Space checks a row, Enter transfers, and Left/Right switch panes. */

export const TransferLayer = /* @__PURE__ */ component<TransferProps>(
  'layer',
  (scope) => {
    const base = useInteractive(scope);
    const previousKey = base.key.bind(base);
    const previousFocusChanged = base.focusChanged.bind(base);
    const drag: Drag = new Drag(base, (x, y) => {
      ui.scrolling = ui.track(x, y, 16);
      return ui.scrolling !== undefined;
    });
    const ui = behavior(base, {
      panes: [new Pane(), new Pane()],
      options: undefined as readonly Option[] | undefined,
      values: undefined as readonly string[] | undefined,
      active: 0 as Side,
      hover: undefined as { side: Side; index: number } | undefined,
      scrolling: undefined as Side | undefined,
      drag,
      get body() {
        return Math.max(0, this.config.height - top - 6);
      },
      get width() {
        return (this.config.width - 42) / 2;
      },
      // Rebuild only on controlled updates. Hover, focus and scrolling touch the
      // visible rows only, even for lists with thousands of options.
      sync() {
        const { options, value } = this.props;
        if (options === this.options && value === this.values) return;
        const left = new Map<string, Item>();
        for (const raw of options) {
          const item = option(raw);
          if (!left.has(item.value)) left.set(item.value, item);
        }
        const right: Item[] = [];
        for (const key of value) {
          const item = left.get(key);
          if (item) {
            right.push(item);
            left.delete(key);
          }
        }
        this.panes[0].replace([...left.values()]);
        this.panes[1].replace(right);
        this.options = options;
        this.values = value;
      },
      visibleTargets(): TransferTarget[] {
        this.sync();
        if (this.width < 48 || this.body < row) return [];
        const targets: TransferTarget[] = [];
        const en = this.props.locale === 'en';
        for (const side of sides) {
          const pane = this.panes[side];
          pane.scroll(pane.offset, this.body);
          const label = side ? (en ? 'Target' : '已选') : en ? 'Source' : '待选';
          const x = side ? this.width + 42 : 0;
          const start = Math.floor(pane.offset / row);
          const end = Math.min(pane.items.length, Math.ceil((pane.offset + this.body) / row));
          for (let i = start; i < end; i++) {
            const item = pane.items[i];
            const y = top + i * row - pane.offset;
            const first = Math.max(top, y);
            targets.push({
              key: JSON.stringify([side, item.value]),
              pane: label,
              name: item.label,
              checked: pane.checked.has(item.value),
              disabled: !this.interactive || item.disabled,
              x,
              y: first,
              width: this.width - 10,
              height: Math.min(top + this.body, y + row) - first,
            });
          }
          targets.push({
            key: 'move-' + side,
            name: side ? (en ? 'Move left' : '移至左栏') : en ? 'Move right' : '移至右栏',
            disabled: !this.interactive || pane.checked.size === 0,
            x: (this.config.width - button) / 2,
            y: this.center(side) - button / 2,
            width: button,
            height: button,
          });
        }
        return targets;
      },
      side(x: number): Side | undefined {
        if (x >= 0 && x < this.width) return 0;
        if (x >= this.width + 42 && x < this.config.width) return 1;
      },
      track(x: number, y: number, size = 10) {
        const side = this.side(x);
        if (side === undefined || y < top || y >= top + this.body) return;
        const end = side ? this.config.width : this.width;
        if (x >= end - size && this.panes[side].items.length * row > this.body) return side;
      },
      index(side: Side, y: number) {
        if (y < top || y >= top + this.body) return -1;
        return Math.floor((this.panes[side].offset + y - top) / row);
      },
      press(x: number, y: number) {
        this.scrolling = this.track(x, y);
        if (this.scrolling !== undefined) this.drag.start(x, y);
      },
      move(side: Side, fallback = false) {
        const pane = this.panes[side];
        const selected = pane.checked;
        const focused = fallback && !selected.size ? pane.items[pane.focus] : undefined;
        if (!selected.size && !focused) return;
        // A wheel gesture may have scrolled the focused row out of sight.
        // Reveal it before accepting a direct keyboard transfer.
        if (
          focused &&
          (pane.focus * row < pane.offset || (pane.focus + 1) * row > pane.offset + this.body)
        ) {
          pane.reveal(this.body);
          this.invalidate();
          return;
        }
        const keys = focused ? new Set([focused.value]) : selected;
        // Keep unknown keys during asynchronous loading. Only the parent commits
        // a move; if it rejects it, selection and the two panes stay unchanged.
        const next = side
          ? this.props.value.filter((v) => !keys.has(v))
          : [
              ...this.props.value,
              ...pane.items.filter((item) => keys.has(item.value)).map((item) => item.value),
            ];
        this.props.onChange(next);
      },
      activate(x: number, y: number) {
        if (!this.interactive) return;
        if (this.drag.active) {
          if (this.scrolling === undefined) return;
          const pane = this.panes[this.scrolling];
          const total = pane.items.length * row;
          if (total <= this.body) return;
          const thumb = this.thumb(total);
          const fraction = (y - top - thumb / 2) / Math.max(1, this.body - thumb);
          if (pane.scroll((total - this.body) * fraction, this.body)) this.invalidate();
          return;
        }
        this.scrolling = undefined;
        const side = this.side(x);
        if (side === undefined) {
          if (Math.abs(x - this.config.width / 2) > button / 2) return;
          for (const from of sides)
            if (Math.abs(y - this.center(from)) <= button / 2) return this.move(from);
          return;
        }
        this.active = side;
        const pane = this.panes[side];
        if (y >= 0 && y < top - 3) pane.toggleAll();
        else pane.toggle(this.index(side, y));
        this.invalidate();
      },
      focusChanged(active: boolean) {
        previousFocusChanged(active);
        if (active) {
          if (!this.panes[this.active].enabled) this.active = this.active ? 0 : 1;
          // Focusing after a wheel gesture must not move a row out from
          // underneath the pointer before its click is dispatched.
          const pane = this.panes[this.active];
          if (pane.focus * row < pane.offset || (pane.focus + 1) * row > pane.offset + this.body) {
            const next = find(pane.items, Math.ceil(pane.offset / row), 1);
            if (next >= 0) pane.focus = next;
          }
        } else this.drag.cancel();
      },
      key(e: KeyboardEvent) {
        if (!this.interactive || e.isComposing) return;
        const pane = this.panes[this.active];
        const { items, focus } = pane;
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') this.active = e.key === 'ArrowRight' ? 1 : 0;
        else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a') pane.toggleAll();
        else if (e.key === ' ') {
          if (!e.repeat) pane.toggle(focus);
        } else if (e.key === 'Enter') {
          e.preventDefault();
          if (!e.repeat) this.move(this.active, true);
          return;
        } else if (e.key === 'Escape' && pane.checked.size) pane.checked.clear();
        else if (['ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'].includes(e.key)) {
          const dir = ['ArrowUp', 'End', 'PageUp'].includes(e.key) ? -1 : 1;
          const step = e.key.startsWith('Page') ? Math.max(1, Math.floor(this.body / row)) : 1;
          const start =
            e.key === 'Home'
              ? 0
              : e.key === 'End'
              ? items.length - 1
              : Math.max(0, Math.min(items.length - 1, focus + dir * step));
          let next = find(items, start, dir);
          if (next < 0 && step > 1) next = find(items, start, -dir);
          if (next >= 0) pane.focus = next;
        } else return previousKey(e);
        e.preventDefault();
        this.panes[this.active].reveal(this.body);
        this.invalidate();
      },
      thumb(total: number) {
        return Math.max(15, (this.body * this.body) / total);
      },
      center(side: Side) {
        return this.config.height / 2 + (side ? 20 : -20);
      },
      drawPane(c: Context, t: Theme, side: Side) {
        const { height } = this.config,
          w = this.width,
          pane = this.panes[side];
        const total = pane.items.length * row;
        pane.scroll(pane.offset, this.body);
        const focused = this.focused && this.active === side;
        const en = this.props.locale === 'en';
        const font = t.font.replace(/([\d.]+)pr\b/g, '$1px');
        c.save();
        if (side) c.translate(w + 42, 0);
        box(c, 1, 1, w - 2, height - 2, 9, t.surface, focused ? t.accent : t.border);
        c.fillStyle = t.border;
        c.fillRect(1, 34, w - 2, 1);
        const short = w < 115 && pane.items.length > 9;
        c.font = font.replace(/^.*?[\d.]+px/, short ? '600 11px' : '600 12px');
        c.textAlign = 'left';
        const all = pane.checked.size > 0 && pane.checked.size === pane.enabled;
        this.checkbox(c, t, 18, all, !pane.enabled, !all && pane.checked.size > 0);
        c.fillStyle = t.text;
        const label = en
          ? short
            ? side
              ? 'To'
              : 'From'
            : side
            ? 'Target'
            : 'Source'
          : side
          ? '已选'
          : '待选';
        const count = compact[en ? 'en' : 'zh-CN'].format(pane.items.length);
        const space = Math.min(w * 0.34, metrics(c, count).width + 4);
        drawText(c, label, 28, 18, w - 39 - space);
        c.textAlign = 'right';
        c.fillStyle = t.muted;
        drawText(c, count, w - 9, 18, space);
        c.beginPath();
        c.rect(1, top, w - 2, this.body);
        c.clip();
        c.font = font;
        if (!pane.items.length) {
          c.textAlign = 'center';
          c.fillStyle = t.muted;
          drawText(c, en ? 'No items' : '暂无数据', w / 2, top + this.body / 2, w - 12);
        }
        c.textAlign = 'left';
        const end = Math.min(pane.items.length, Math.ceil((pane.offset + this.body) / row));
        for (let i = Math.floor(pane.offset / row); i < end; i++) {
          const item = pane.items[i];
          const checked = pane.checked.has(item.value);
          const y = top + (i + 0.5) * row - pane.offset;
          const hovered =
            this.hovered && this.hover?.side === side && this.hover.index === i && !item.disabled;
          const active = focused && pane.focus === i;
          const right = total > this.body ? 9 : 4;
          if (checked || hovered || active)
            box(
              c,
              4,
              y - row / 2 + 2,
              w - 4 - right,
              row - 4,
              6,
              checked || hovered ? t.soft : t.surface,
              active ? t.accent : undefined
            );
          this.checkbox(c, t, y, checked, !!item.disabled);
          c.fillStyle = item.disabled ? t.muted : checked ? t.accent : t.text;
          drawText(c, item.label, 28, y, w - 33 - right);
        }
        if (total > this.body) {
          const thumb = this.thumb(total);
          const y = top + (pane.offset * (this.body - thumb)) / (total - this.body);
          box(c, w - 6, y, 3, thumb, 1.5, t.border);
        }
        c.restore();
      },
      checkbox(c: Context, t: Theme, y: number, checked: boolean, disabled: boolean, partial = false) {
        const active = checked || partial;
        box(
          c,
          9,
          y - 6.5,
          13,
          13,
          3.5,
          active ? t.accent : disabled ? t.soft : t.surface,
          active ? t.accent : t.border
        );
        if (!active) return;
        c.strokeStyle = '#fff';
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(12, y);
        if (!partial) c.lineTo(14.5, y + 2.5);
        c.lineTo(19, partial ? y : y - 2.5);
        c.stroke();
      },
      drawArrow(c: Context, t: Theme, side: Side) {
        const x = this.config.width / 2,
          y = this.center(side);
        const ready = this.panes[side].checked.size > 0;
        box(
          c,
          x - button / 2,
          y - button / 2,
          button,
          button,
          8,
          ready ? t.accent : t.surface,
          ready ? t.accent : t.border
        );
        const dir = side ? -1 : 1;
        c.strokeStyle = ready ? '#fff' : t.muted;
        c.lineWidth = 1.7;
        c.beginPath();
        c.moveTo(x - dir * 6, y);
        c.lineTo(x + dir * 6, y);
        c.moveTo(x + dir, y - 5);
        c.lineTo(x + dir * 6, y);
        c.lineTo(x + dir, y + 5);
        c.stroke();
      },
    });
    scope.onMount(() => {
      ui.drag.mount();
      ui.addEventListener('mousemove', ({ x, y }) => {
        if (!ui.interactive || ui.drag.active) return;
        const side = ui.side(x);
        const index = side === undefined ? -1 : ui.index(side, y);
        if (side === ui.hover?.side && (side === undefined || index === ui.hover?.index)) return;
        ui.hover = side === undefined ? undefined : { side, index };
        ui.invalidate();
      });
      ui.addEventListener('out', () => {
        ui.hover = undefined;
      });
      ui.addEventListener('wheel', ({ x, y, event }) => {
        const side = ui.side(x);
        const e = event as WheelEvent;
        if (!ui.interactive || side === undefined || y < top || e.ctrlKey || !e.deltaY) return;
        const pane = ui.panes[side];
        const unit = e.deltaMode === 1 ? row : e.deltaMode === 2 ? ui.body : 1;
        if (!pane.scroll(pane.offset + e.deltaY * unit, ui.body)) return;
        if (e.cancelable && !ui.host?.root.config.passiveWheel) e.preventDefault();
        e.stopPropagation();
        ui.hover = { side, index: ui.index(side, y) };
        ui.invalidate();
      });
    });
    scope.onCleanup(() => {
      ui.drag.destroy();
    });
    return (b: Brush) => {
      ui.sync();
      if (ui.props.disabled) {
        ui.drag.cancel();
      }
      if (ui.width < 48 || ui.body < row) return;
      const c = b.ctx;
      const t = theme(ui.props);
      c.save();
      try {
        c.scale(ui.PR, ui.PR);
        c.textBaseline = 'middle';
        c.lineJoin = c.lineCap = 'round';
        if (ui.props.disabled) c.globalAlpha *= 0.5;
        for (const side of sides) {
          ui.drawPane(c, t, side);
          ui.drawArrow(c, t, side);
        }
      } finally {
        c.restore();
      }
    };
  },
  { focusable: true, width: 500, height: 300 }
);
export type Transfer = Interactive<TransferProps> & { visibleTargets(): TransferTarget[] };
export const Transfer = TransferLayer.surface as LayerSurface<Transfer>;

function box(
  c: Context,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  stroke?: string
) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
  if (stroke) {
    c.lineWidth = 1;
    c.strokeStyle = stroke;
    c.stroke();
  }
}
