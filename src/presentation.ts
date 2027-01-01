import { component, type LayerSurface } from 'motmot/runtime';

import { behavior } from './behavior';
import { useInteractive, type Interactive } from './focus';
import type { Brush } from 'motmot/core';
import { brushLabel } from 'motmot-text';

import type { Cell } from './layout';
import { type Styled, type Theme, theme } from './theme';

function arrow(b: Brush, t: Theme, ratio: number, x: number, y: number, direction: number, hot: boolean) {
  b.circle([x, y, 13], {
    fillStyle: hot ? t.soft : t.surface,
    strokeStyle: hot ? t.accent : t.border,
    lineWidth: ratio,
  });
  const a = x - direction * 1.6,
    z = x + direction * 2.3;
  b.lines(
    [
      [a, y - 4, z, y],
      [z, y, a, y + 4],
    ],
    { strokeStyle: hot ? t.accent : t.text, lineWidth: ratio * 1.6, lineCap: 'round' }
  );
}
function label(
  b: Brush,
  ratio: number,
  text: string,
  x: number,
  y: number,
  w: number,
  color: string,
  font: string
) {
  brushLabel(b, ratio, text, [x, y, w], {
    font,
    fillStyle: color,
    textAlign: 'center',
    textBaseline: 'middle',
  });
}
function sized(t: Theme, size: number) {
  return t.font.replace(/^.*?[\d.]+(?:pr|px)/, '600 ' + size + 'pr');
}

export interface CalendarProps extends Styled {
  /** Controlled calendar date in YYYY-MM-DD format. */
  value: string;
  onChange: (date: string) => void;
}

// Date-only arithmetic uses UTC throughout, including in DST transitions.
const dayMs = 86400000;
const iso = (date: Date) => date.toISOString().slice(0, 10);
const monday = (date: Date) => (date.getUTCDay() + 6) % 7;
const daysFrom = (date: Date, n: number) => new Date(date.getTime() + n * dayMs);
const validYear = (date: Date) => date.getUTCFullYear() >= 1 && date.getUTCFullYear() <= 9999;
const englishMonth = new Intl.DateTimeFormat('en', { year: 'numeric', month: 'long', timeZone: 'UTC' });
function initialDate(value: string) {
  const parsed = new Date(value + 'T00:00:00Z');
  if (validYear(parsed) && iso(parsed) === value) return parsed;
  const today = new Date();
  return new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()));
}

export const CalendarLayer = /* @__PURE__ */ component<CalendarProps>(
  'layer',
  (scope) => {
    const base = useInteractive(scope);
    const previousKey = base.key.bind(base);
    const ui = behavior(base, {
      source: undefined as string | undefined,
      focusDate: new Date(),
      hover: undefined as number | undefined,
      get layout() {
        const { width: w, height: h } = this.config;
        const header = Math.min(40, h * 0.16),
          top = header + Math.min(26, h * 0.11);
        return { header, top, col: (w - 14) / 7, row: (h - top - 6) / 6 };
      },
      // Negative indices are the previous and next month controls.
      hit(x: number, y: number) {
        const { header, top, col, row } = this.layout;
        if (y < header) return x < header ? -1 : x >= this.config.width - header ? -2 : undefined;
        const i = Math.floor((x - 7) / col),
          j = Math.floor((y - top) / row);
        if (i >= 0 && i < 7 && j >= 0 && j < 6) return j * 7 + i;
      },
      first() {
        const first = daysFrom(this.focusDate, 1 - this.focusDate.getUTCDate());
        return daysFrom(first, -monday(first));
      },
      move(date: Date, commit = false) {
        if (!validYear(date) || this.props.disabled) return;
        this.focusDate = date;
        this.invalidate();
        if (commit && iso(date) !== this.props.value) this.props.onChange(iso(date));
      },
      month(step: number) {
        const end = new Date(this.focusDate);
        end.setUTCMonth(end.getUTCMonth() + step + 1, 0);
        end.setUTCDate(Math.min(this.focusDate.getUTCDate(), end.getUTCDate()));
        this.move(end);
      },
      activate(x: number, y: number) {
        const i = this.hit(x, y);
        if (i === undefined) return;
        if (i < 0) this.month(i === -1 ? -1 : 1);
        else this.move(daysFrom(this.first(), i), true);
      },
      key(e: KeyboardEvent) {
        const d = this.focusDate;
        switch (e.key) {
          case 'ArrowLeft':
            this.move(daysFrom(d, -1));
            break;
          case 'ArrowRight':
            this.move(daysFrom(d, 1));
            break;
          case 'ArrowUp':
            this.move(daysFrom(d, -7));
            break;
          case 'ArrowDown':
            this.move(daysFrom(d, 7));
            break;
          case 'Home':
            this.move(daysFrom(d, -monday(d)));
            break;
          case 'End':
            this.move(daysFrom(d, 6 - monday(d)));
            break;
          case 'PageUp':
            this.month(e.shiftKey ? -12 : -1);
            break;
          case 'PageDown':
            this.month(e.shiftKey ? 12 : 1);
            break;
          case 'Enter':
          case ' ':
            this.move(d, true);
            break;
          default:
            return previousKey(e);
        }
        e.preventDefault();
      },
    });
    scope.onMount(() => {
      ui.addEventListener('mousemove', ({ x, y }) => {
        const index = ui.hit(x, y);
        if (ui.hover === index || ui.props.disabled) return;
        ui.hover = index;
        ui.invalidate();
      });
      ui.addEventListener('out', () => {
        ui.hover = undefined;
      });
    });
    return (b: Brush) => {
      const { width: w, height: h } = ui.config;
      const { value, disabled, locale } = ui.props;
      if (ui.source !== value) {
        ui.source = value;
        ui.focusDate = initialDate(value);
      }
      const t = theme(ui.props),
        pr = ui.PR;
      const { header, top, col, row } = ui.layout;
      if (col < 10 || row < 10) return;
      const focus = ui.focused && !disabled;
      const hover = ui.hovered && !disabled ? ui.hover : undefined;
      const english = locale === 'en',
        d = ui.focusDate;
      const title = english
        ? englishMonth.format(d)
        : d.getUTCFullYear() + ' 年 ' + (d.getUTCMonth() + 1) + ' 月';
      const names = english ? ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] : Array.from('一二三四五六日');
      const c = b.ctx;
      c.save();
      try {
        if (disabled) c.globalAlpha *= 0.52;
        b.circleRect([0.5, 0.5, w - 1, h - 1, 12], {
          fillStyle: t.surface,
          strokeStyle: t.border,
          lineWidth: pr,
        });
        arrow(b, t, pr, header / 2, header / 2, -1, hover === -1);
        arrow(b, t, pr, w - header / 2, header / 2, 1, hover === -2);
        label(b, pr, title, w / 2, header / 2, w - header * 2, t.text, sized(t, 14));
        names.forEach((name, i) =>
          label(b, pr, name, 7 + (i + 0.5) * col, (header + top) / 2, col, t.muted, sized(t, 11))
        );
        const r = Math.max(1, Math.min(row / 2 - 2, col / 2 - 2, 17));
        const first = ui.first();
        for (let i = 0; i < 42; i++) {
          const date = daysFrom(first, i);
          if (!validYear(date)) continue;
          const active = iso(date) === value,
            focused = focus && date.getTime() === d.getTime();
          const x = 7 + ((i % 7) + 0.5) * col,
            y = top + (Math.floor(i / 7) + 0.5) * row;
          const current = date.getUTCMonth() === d.getUTCMonth();
          if (active || focused || hover === i)
            b.circle([x, y, r], { fillStyle: active ? t.accent : t.soft });
          if (focused) b.circle([x, y, r + 1.6], { strokeStyle: t.accent, lineWidth: pr });
          label(
            b,
            pr,
            String(date.getUTCDate()),
            x,
            y,
            col,
            active ? t.surface : focused ? t.accent : current ? t.text : t.muted,
            active ? sized(t, 13) : t.font
          );
        }
      } finally {
        c.restore();
      }
    };
  },
  { focusable: true, width: 320, height: 320 }
);
export type Calendar = Interactive<CalendarProps>;
export const Calendar = CalendarLayer.surface as LayerSurface<Calendar>;

export interface CarouselProps extends Styled {
  items: readonly string[];
  /** Zero-based controlled slide index. */
  value: number;
  onChange: (index: number) => void;
  /** Use a unique child key per slide. Two slides can be visible during motion. */
  renderItem?: (item: string, box: Cell, index: number) => void;
}

const wrap = (i: number, n: number) => ((i % n) + n) % n;

export const CarouselLayer = /* @__PURE__ */ component<CarouselProps>(
  'layer',
  (scope) => {
    const base = useInteractive(scope);
    const previousKey = base.key.bind(base);
    const ui = behavior(base, {
      count: 0,
      destination: 0,
      direction: 0,
      get interactive() {
        return !this.props.disabled && this.props.items.length > 1;
      },
      get index() {
        const { items, value } = this.props;
        return Math.max(0, Math.min(items.length - 1, Number.isFinite(value) ? Math.trunc(value) : 0));
      },
      get layout() {
        const { width: w, height: h } = this.config,
          n = this.props.items.length;
        const bar = n > 1 ? Math.min(36, h * 0.4) : 0;
        const dots = Math.max(0, Math.min(n, Math.floor((w - 2 * bar) / 20), 9));
        const start = Math.max(0, Math.min(n - dots, this.index - Math.floor(dots / 2)));
        return { bar, dots, start, left: (w - 20 * dots) / 2, body: h - bar };
      },
      hit(x: number, y: number) {
        const { bar, dots, start, left, body } = this.layout;
        if (y < body || !bar) return;
        if (x < bar) return -1;
        if (x >= this.config.width - bar) return -2;
        const dot = Math.floor((x - left) / 20);
        if (dot >= 0 && dot < dots) return start + dot;
      },
      acceptsPointer(x: number, y: number) {
        return this.hit(x, y) !== undefined;
      },
      change(index: number, direction = 0) {
        if (!this.interactive || this.index === index) return;
        this.direction = direction;
        this.props.onChange(index);
      },
      step(direction: number) {
        this.change(wrap(this.index + direction, this.props.items.length), direction);
      },
      activate(x: number, y: number) {
        const hit = this.hit(x, y);
        if (hit === undefined) return;
        if (hit < 0) this.step(hit === -1 ? -1 : 1);
        else this.change(hit);
      },
      key(e: KeyboardEvent) {
        switch (e.key) {
          case 'ArrowLeft':
            this.step(-1);
            break;
          case 'Enter':
          case ' ':
          case 'ArrowRight':
            this.step(1);
            break;
          case 'Home':
            this.change(0);
            break;
          case 'End':
            this.change(this.props.items.length - 1);
            break;
          default:
            return previousKey(e);
        }
        e.preventDefault();
      },
      // Follow the shortest path across the seam, preserving velocity on rapid inputs.
      position(index: number, n: number) {
        const reset = n !== this.count;
        if (reset) {
          this.count = n;
          this.destination = index;
        } else {
          let delta = index - wrap(this.destination, n);
          if (Math.abs(delta) > n / 2) delta -= Math.sign(delta) * n;
          if (this.direction && Math.abs(delta) === n / 2) delta = this.direction * Math.abs(delta);
          this.destination += delta;
        }
        this.direction = 0;
        return this.spring('slide', this.destination, 26, reset);
      },
    });
    return (b: Brush) => {
      const { items, renderItem, disabled, locale } = ui.props;
      const { width: w, height: h } = ui.config;
      const n = items.length,
        pr = ui.PR,
        t = theme(ui.props);
      const { body, bar, dots, start, left } = ui.layout;
      if (!w || !h) return;
      if (!n) {
        ui.count = 0;
        label(b, pr, locale === 'en' ? 'No slides' : '暂无内容', w / 2, h / 2, w, t.muted, t.font);
        return;
      }
      const index = ui.index,
        pos = ui.position(index, n);
      const c = b.ctx;
      c.save();
      try {
        if (disabled) c.globalAlpha *= 0.52;
        const focus = !disabled && ui.focused && n > 1;
        b.circleRect([0.5, 0.5, w - 1, h - 1, 12], {
          fillStyle: t.surface,
          strokeStyle: focus ? t.accent : t.border,
          lineWidth: pr,
        });
        c.save();
        try {
          c.beginPath();
          c.roundRect(pr, pr, Math.max(0, w - 2) * pr, Math.max(0, h - 2) * pr, 11 * pr);
          c.clip();
          c.beginPath();
          c.rect(0, 0, w * pr, body * pr);
          c.clip();
          b.rect([0, 0, w, body], { fillStyle: t.soft });
          for (let i = Math.floor(pos); i <= Math.ceil(pos); i++) {
            const slide = wrap(i, n),
              item = items[slide],
              x = (i - pos) * w;
            if (renderItem) renderItem(item, { x, y: 0, width: w, height: body }, slide);
            else {
              const counter = String(slide + 1).padStart(2, '0') + ' / ' + String(n).padStart(2, '0');
              label(b, pr, counter, x + w / 2, body * 0.32, w - 16, t.accent, sized(t, 11));
              label(b, pr, item, x + w / 2, body * 0.65, w - 16, t.text, sized(t, 17));
            }
          }
        } finally {
          c.restore();
        }
        if (n < 2) return;
        const y = body + bar / 2;
        arrow(b, t, pr, bar / 2, y, -1, false);
        arrow(b, t, pr, w - bar / 2, y, 1, false);
        for (let i = 0; i < dots; i++) {
          const x = left + (i + 0.5) * 20;
          if (i + start === index) b.circleRect([x - 6, y - 2.5, 12, 5, 2.5], { fillStyle: t.accent });
          else b.circle([x, y, 2.5], { fillStyle: t.muted });
        }
      } finally {
        c.restore();
      }
    };
  },
  { focusable: true, width: 320, height: 180 }
);
export type Carousel = Interactive<CarouselProps>;
export const Carousel = CarouselLayer.surface as LayerSurface<Carousel>;
