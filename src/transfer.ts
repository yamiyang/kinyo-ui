import type { Brush } from 'motmot/core';
import { drawText, metrics } from 'motmot-text';
import { option, type Option } from './choice';
import { Interactive } from './focus';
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

/** Space checks a row, Enter transfers, and Left/Right switch panes. */
export class Transfer extends Interactive<TransferProps> {
  private panes = [new Pane(), new Pane()];
  private options?: readonly Option[];
  private values?: readonly string[];
  private active: Side = 0;
  private hover?: { side: Side; index: number };
  private scrolling?: Side;
  private drag = new Drag(this, (x, y) => {
    this.scrolling = this.track(x, y, 16);
    return this.scrolling !== undefined;
  });

  private get body() {
    return Math.max(0, this.config.height - top - 6);
  }

  private get width() {
    return (this.config.width - 42) / 2;
  }

  // Rebuild only on controlled updates. Hover, focus and scrolling touch the
  // visible rows only, even for lists with thousands of options.
  private sync() {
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
  }

  private side(x: number): Side | undefined {
    if (x >= 0 && x < this.width) return 0;
    if (x >= this.width + 42 && x < this.config.width) return 1;
  }

  private track(x: number, y: number, size = 10) {
    const side = this.side(x);
    if (side === undefined || y < top || y >= top + this.body) return;
    const end = side ? this.config.width : this.width;
    if (x >= end - size && this.panes[side].items.length * row > this.body) return side;
  }

  private index(side: Side, y: number) {
    if (y < top || y >= top + this.body) return -1;
    return Math.floor((this.panes[side].offset + y - top) / row);
  }

  created() {
    super.created();
    this.drag.mount();
    this.addEventListener('mousemove', ({ x, y }) => {
      if (!this.interactive || this.drag.active) return;
      const side = this.side(x);
      const index = side === undefined ? -1 : this.index(side, y);
      if (side === this.hover?.side && (side === undefined || index === this.hover?.index)) return;
      this.hover = side === undefined ? undefined : { side, index };
      this.invalidate();
    });
    this.addEventListener('out', () => {
      this.hover = undefined;
    });
    this.addEventListener('wheel', ({ x, y, event }) => {
      const side = this.side(x);
      const e = event as WheelEvent;
      if (!this.interactive || side === undefined || y < top || e.ctrlKey || !e.deltaY) return;
      const pane = this.panes[side];
      const unit = e.deltaMode === 1 ? row : e.deltaMode === 2 ? this.body : 1;
      if (!pane.scroll(pane.offset + e.deltaY * unit, this.body)) return;
      if (e.cancelable && !this.host?.root.config.passiveWheel) e.preventDefault();
      e.stopPropagation();
      this.hover = { side, index: this.index(side, y) };
      this.invalidate();
    });
  }

  destroyed() {
    this.drag.destroy();
    super.destroyed();
  }

  press(x: number, y: number) {
    this.scrolling = this.track(x, y);
    if (this.scrolling !== undefined) this.drag.start(x, y);
  }

  private move(side: Side, fallback = false) {
    const pane = this.panes[side];
    const selected = pane.checked;
    const focused = fallback && !selected.size ? pane.items[pane.focus] : undefined;
    if (!selected.size && !focused) return;
    // A wheel gesture may have scrolled the focused row out of sight.
    // Reveal it before accepting a direct keyboard transfer.
    if (focused && (pane.focus * row < pane.offset || (pane.focus + 1) * row > pane.offset + this.body)) {
      pane.reveal(this.body);
      this.invalidate();
      return;
    }
    const keys = focused ? new Set([focused.value]) : selected;
    // Keep unknown keys during asynchronous loading. Only the parent commits
    // a move; if it rejects it, selection and the two panes stay unchanged.
    const next = side
      ? this.props.value.filter((v) => !keys.has(v))
      : [...this.props.value, ...pane.items.filter((item) => keys.has(item.value)).map((item) => item.value)];
    this.props.onChange(next);
  }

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
      for (const from of sides) if (Math.abs(y - this.center(from)) <= button / 2) return this.move(from);
      return;
    }
    this.active = side;
    const pane = this.panes[side];
    if (y >= 0 && y < top - 3) pane.toggleAll();
    else pane.toggle(this.index(side, y));
    this.invalidate();
  }

  focusChanged(active: boolean) {
    super.focusChanged(active);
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
  }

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
    } else return super.key(e);
    e.preventDefault();
    this.panes[this.active].reveal(this.body);
    this.invalidate();
  }

  private thumb(total: number) {
    return Math.max(15, (this.body * this.body) / total);
  }

  private center(side: Side) {
    return this.config.height / 2 + (side ? 20 : -20);
  }

  render() {
    return (b: Brush) => {
      void this.state.revision;
      this.sync();
      if (this.props.disabled) {
        this.drag.cancel();
        if (this.host?.active === this) this.host.focus();
      }
      if (this.width < 48 || this.body < row) return;
      const c = b.ctx;
      const t = theme(this.props);
      c.save();
      try {
        c.scale(this.PR, this.PR);
        c.textBaseline = 'middle';
        c.lineJoin = c.lineCap = 'round';
        if (this.props.disabled) c.globalAlpha *= 0.5;
        for (const side of sides) {
          this.drawPane(c, t, side);
          this.drawArrow(c, t, side);
        }
      } finally {
        c.restore();
      }
    };
  }

  private drawPane(c: Context, t: Theme, side: Side) {
    const { height } = this.config,
      w = this.width,
      pane = this.panes[side];
    const total = pane.items.length * row;
    pane.scroll(pane.offset, this.body);
    const focused = this.state.focused && this.active === side;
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
    const label = en ? (short ? (side ? 'To' : 'From') : side ? 'Target' : 'Source') : side ? '已选' : '待选';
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
        this.state.hover && this.hover?.side === side && this.hover.index === i && !item.disabled;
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
  }

  private checkbox(c: Context, t: Theme, y: number, checked: boolean, disabled: boolean, partial = false) {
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
  }

  private drawArrow(c: Context, t: Theme, side: Side) {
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
  }
}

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
