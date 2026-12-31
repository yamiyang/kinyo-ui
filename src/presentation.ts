import type { Brush } from 'motmot/core';
import { brushLabel } from 'motmot-text';
import { Interactive } from './focus';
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

export class Calendar extends Interactive<CalendarProps> {
  private source?: string;
  private focusDate = new Date();
  private hover?: number;
  created() {
    super.created();
    this.addEventListener('mousemove', ({ x, y }) => {
      const index = this.hit(x, y);
      if (this.hover === index || this.props.disabled) return;
      this.hover = index;
      this.invalidate();
    });
    this.addEventListener('out', () => {
      this.hover = undefined;
    });
  }
  private get layout() {
    const { width: w, height: h } = this.config;
    const header = Math.min(40, h * 0.16),
      top = header + Math.min(26, h * 0.11);
    return { header, top, col: (w - 14) / 7, row: (h - top - 6) / 6 };
  }
  // Negative indices are the previous and next month controls.
  private hit(x: number, y: number) {
    const { header, top, col, row } = this.layout;
    if (y < header) return x < header ? -1 : x >= this.config.width - header ? -2 : undefined;
    const i = Math.floor((x - 7) / col),
      j = Math.floor((y - top) / row);
    if (i >= 0 && i < 7 && j >= 0 && j < 6) return j * 7 + i;
  }
  private first() {
    const first = daysFrom(this.focusDate, 1 - this.focusDate.getUTCDate());
    return daysFrom(first, -monday(first));
  }
  private move(date: Date, commit = false) {
    if (!validYear(date) || this.props.disabled) return;
    this.focusDate = date;
    this.invalidate();
    if (commit && iso(date) !== this.props.value) this.props.onChange(iso(date));
  }
  private month(step: number) {
    const end = new Date(this.focusDate);
    end.setUTCMonth(end.getUTCMonth() + step + 1, 0);
    end.setUTCDate(Math.min(this.focusDate.getUTCDate(), end.getUTCDate()));
    this.move(end);
  }
  activate(x: number, y: number) {
    const i = this.hit(x, y);
    if (i === undefined) return;
    if (i < 0) this.month(i === -1 ? -1 : 1);
    else this.move(daysFrom(this.first(), i), true);
  }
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
        return super.key(e);
    }
    e.preventDefault();
  }
  render() {
    return (b: Brush) => {
      void this.state.revision;
      const { width: w, height: h } = this.config;
      const { value, disabled, locale } = this.props;
      if (this.source !== value) {
        this.source = value;
        this.focusDate = initialDate(value);
      }
      const t = theme(this.props),
        pr = this.PR;
      const { header, top, col, row } = this.layout;
      if (col < 10 || row < 10) return;
      const focus = this.state.focused && !disabled;
      const hover = this.state.hover && !disabled ? this.hover : undefined;
      const english = locale === 'en',
        d = this.focusDate;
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
        const first = this.first();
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
  }
}

export interface CarouselProps extends Styled {
  items: readonly string[];
  /** Zero-based controlled slide index. */
  value: number;
  onChange: (index: number) => void;
  /** Use a unique child key per slide. Two slides can be visible during motion. */
  renderItem?: (item: string, box: Cell, index: number) => void;
}

const wrap = (i: number, n: number) => ((i % n) + n) % n;

export class Carousel extends Interactive<CarouselProps> {
  private count = 0;
  private destination = 0;
  private direction = 0;
  get interactive() {
    return super.interactive && this.props.items.length > 1;
  }
  private get index() {
    const { items, value } = this.props;
    return Math.max(0, Math.min(items.length - 1, Number.isFinite(value) ? Math.trunc(value) : 0));
  }
  private get layout() {
    const { width: w, height: h } = this.config,
      n = this.props.items.length;
    const bar = n > 1 ? Math.min(36, h * 0.4) : 0;
    const dots = Math.max(0, Math.min(n, Math.floor((w - 2 * bar) / 20), 9));
    const start = Math.max(0, Math.min(n - dots, this.index - Math.floor(dots / 2)));
    return { bar, dots, start, left: (w - 20 * dots) / 2, body: h - bar };
  }
  private hit(x: number, y: number) {
    const { bar, dots, start, left, body } = this.layout;
    if (y < body || !bar) return;
    if (x < bar) return -1;
    if (x >= this.config.width - bar) return -2;
    const dot = Math.floor((x - left) / 20);
    if (dot >= 0 && dot < dots) return start + dot;
  }
  protected acceptsPointer(x: number, y: number) {
    return this.hit(x, y) !== undefined;
  }
  private change(index: number, direction = 0) {
    if (!this.interactive || this.index === index) return;
    this.direction = direction;
    this.props.onChange(index);
  }
  private step(direction: number) {
    this.change(wrap(this.index + direction, this.props.items.length), direction);
  }
  activate(x: number, y: number) {
    const hit = this.hit(x, y);
    if (hit === undefined) return;
    if (hit < 0) this.step(hit === -1 ? -1 : 1);
    else this.change(hit);
  }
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
        return super.key(e);
    }
    e.preventDefault();
  }
  // Follow the shortest path across the seam, preserving velocity on rapid inputs.
  private position(index: number, n: number) {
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
  }
  render() {
    return (b: Brush) => {
      const { items, renderItem, disabled, locale } = this.props;
      const { width: w, height: h } = this.config;
      const n = items.length,
        pr = this.PR,
        t = theme(this.props);
      const { body, bar, dots, start, left } = this.layout;
      if (!w || !h) return;
      if (!n) {
        this.count = 0;
        label(b, pr, locale === 'en' ? 'No slides' : '暂无内容', w / 2, h / 2, w, t.muted, t.font);
        return;
      }
      const index = this.index,
        pos = this.position(index, n);
      const c = b.ctx;
      c.save();
      try {
        if (disabled) c.globalAlpha *= 0.52;
        const focus = !disabled && this.state.focused && n > 1;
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
  }
}
