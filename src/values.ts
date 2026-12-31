import { brushLabel, drawText } from 'motmot-text';
import { Brush } from 'motmot/core';
import { Styled, theme } from './theme';
import { Drag } from './drag';
import { Interactive } from './focus';
import { panel, showPopup, webField } from './popup';

export interface NumericProps extends Styled {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
}
export interface PageProps extends Styled {
  value: number;
  onChange: (value: number) => void;
  total: number;
}
abstract class Numeric<P extends NumericProps = NumericProps> extends Interactive<P> {
  get min() {
    return this.props.min ?? 0;
  }
  get max() {
    return Math.max(this.min, this.props.max ?? 100);
  }
  get step() {
    return Math.max(Number.EPSILON, this.props.step ?? 1);
  }
  choose(n: number) {
    const next = this.min + Math.round((n - this.min) / this.step) * this.step;
    const clamped = Math.min(this.max, Math.max(this.min, +next.toPrecision(12)));
    if (clamped !== this.props.value) this.props.onChange(clamped);
  }
  key(e: KeyboardEvent) {
    const v = this.props.value;
    const keys: Record<string, number> = {
      ArrowUp: v + this.step,
      ArrowRight: v + this.step,
      ArrowDown: v - this.step,
      ArrowLeft: v - this.step,
      Home: this.min,
      End: this.max,
    };
    if (Object.hasOwnProperty.call(keys, e.key)) {
      e.preventDefault();
      this.choose(keys[e.key]);
    } else super.key(e);
  }
}

export class InputNumber extends Numeric {
  activate(x: number) {
    if (x < 40 || x > this.config.width - 40) this.choose(this.props.value + (x < 40 ? -1 : 1) * this.step);
  }
  render() {
    return (b: Brush) => {
      const t = theme(this.props),
        { width: w, height: h } = this.config;
      const web = t.appearance === 'web';
      if (web) webField(b, this, t);
      else
        b.circleRect([1, 1, w - 2, h - 2, 8], {
          fillStyle: t.surface,
          strokeStyle: this.state.focused ? t.accent : t.border,
          lineWidth: this.PR,
        });
      const pad = web ? Math.min(10, h / 4) : 2;
      for (const x of [40, w - 40]) b.rect([x, pad, 1, h - 2 * pad], { fillStyle: t.border });
      const p = this.props.value;
      for (const [i, label] of ['−', String(p), '+'].entries())
        brushLabel(b, this.PR, label, [[20, w / 2, w - 20][i], h / 2], {
          textAlign: 'center',
          textBaseline: 'middle',
          font: i === 1 ? t.font : '18pr system-ui',
          fillStyle: (i === 0 && p <= this.min) || (i === 2 && p >= this.max) ? t.border : t.text,
        });
    };
  }
}

export abstract class RangeControl<P extends NumericProps = NumericProps> extends Numeric<P> {
  protected drag = new Drag(this);
  created() {
    super.created();
    this.drag.mount();
  }
  press(x: number, y = this.config.height / 2) {
    this.drag.start(x, y);
  }
  protected get ratio() {
    return Math.max(0, Math.min(1, (this.props.value - this.min) / (this.max - this.min || 1)));
  }
  protected position() {
    return this.spring('value', this.ratio, 27, this.drag.active);
  }
  activate(x: number, _y = 0) {
    this.choose(this.min + ((x - 10) / (this.config.width - 20)) * (this.max - this.min));
  }
  destroyed() {
    this.drag.destroy();
    super.destroyed();
  }
}
export class Slider extends RangeControl {
  render() {
    return (b: Brush) => {
      const t = theme(this.props),
        w = this.config.width - 20,
        y = this.config.height / 2;
      const x = w * this.ratio;
      const active = !this.props.disabled && (this.state.focused || this.drag.active);
      const radius = this.spring('thumb', this.drag.active ? 8 : this.state.hover ? 7.5 : 7, 40);
      b.circleRect([10, y - 3, w, 6, 3], { fillStyle: t.border });
      if (x > 0) b.circleRect([10, y - 3, x, 6, 3], { fillStyle: t.accent });
      if (active) b.circle([x + 10, y, 11], { fillStyle: t.accent, globalAlpha: 0.12 });
      if (t.appearance === 'web') {
        b.circle([x + 10, y, radius + 1.2], {
          fillStyle: t.surface,
          shadowColor: 'rgba(16,24,40,0.22)',
          shadowBlur: 3 * this.PR,
          shadowOffsetY: this.PR,
        });
        b.circle([x + 10, y, radius - 1], { fillStyle: t.accent });
      } else
        b.circle([x + 10, y, radius], {
          fillStyle: t.surface,
          strokeStyle: t.accent,
          lineWidth: this.PR * 2.4,
        });
    };
  }
}
export class Rate extends Numeric {
  get max() {
    return this.props.max ?? 5;
  }
  activate(x: number) {
    this.choose(Math.floor((x / this.config.width) * this.max) + 1);
  }
  render() {
    return (b: Brush) => {
      const t = theme(this.props),
        w = this.config.width / this.max;
      for (let i = 0; i < this.max; i++)
        brushLabel(b, this.PR, '★', [w * (i + 0.5), this.config.height / 2], {
          font: Math.min(w - 3, this.config.height - 4) + 'pr system-ui',
          textAlign: 'center',
          textBaseline: 'middle',
          fillStyle: i < this.props.value ? t.accent : t.border,
        });
    };
  }
}
export class Pagination extends Numeric<PageProps> {
  get min() {
    return 1;
  }
  get max() {
    return Math.max(1, this.props.total);
  }
  pages() {
    const start = Math.max(1, Math.min(this.max - 4, this.props.value - 2));
    return Array.from({ length: Math.min(5, this.max) }, (_, i) => start + i);
  }
  activate(x: number) {
    const pages = this.pages(),
      i = Math.floor((x / this.config.width) * (pages.length + 2));
    this.choose(i === 0 ? this.props.value - 1 : i > pages.length ? this.props.value + 1 : pages[i - 1]);
  }
  render() {
    return (b: Brush) => {
      const t = theme(this.props),
        pages = this.pages(),
        w = this.config.width / (pages.length + 2),
        h = this.config.height;
      ['‹', ...pages, '›'].forEach((v, i) => {
        const active = this.props.value === v;
        if (active) b.circleRect([w * i + 2, 2, w - 4, h - 4, 7], { fillStyle: t.accent });
        brushLabel(b, this.PR, String(v), [(i + 0.5) * w, h / 2], {
          textBaseline: 'middle',
          textAlign: 'center',
          font: typeof v === 'number' ? t.font : '21pr system-ui',
          fillStyle: active ? t.surface : t.text,
        });
      });
    };
  }
}

export interface ColorProps extends Styled {
  value: string;
  colors: readonly string[];
  onChange: (color: string) => void;
}
export class ColorPicker extends Interactive<ColorProps> {
  activate(x: number) {
    const color = this.props.colors[Math.floor((x / this.config.width) * this.props.colors.length)];
    if (color) this.props.onChange(color);
  }
  key(e: KeyboardEvent) {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const c = this.props.colors,
        n = c.length;
      e.preventDefault();
      if (n) this.props.onChange(c[(c.indexOf(this.props.value) + n + (e.key === 'ArrowLeft' ? -1 : 1)) % n]);
    } else super.key(e);
  }
  render() {
    return (b: Brush) => {
      const w = this.config.width / this.props.colors.length,
        y = this.config.height / 2,
        r = Math.min(w / 2 - 4, y - 4);
      this.props.colors.forEach((color, i) => {
        const x = (i + 0.5) * w;
        b.circle([x, y, r], { fillStyle: color });
        if (color === this.props.value)
          b.circle([x, y, r + 2.6], { strokeStyle: color, lineWidth: 1.6 * this.PR });
      });
    };
  }
}

export interface DatePickerProps extends Styled {
  value: string;
  onChange: (isoDate: string) => void;
  placeholder?: string;
}
const iso = (d: Date) =>
  [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join(
    '-'
  );
export class DatePicker extends Interactive<DatePickerProps> {
  private popup?: ReturnType<typeof showPopup>;
  private date = new Date();
  private close = () => {
    this.popup?.remove();
    this.popup = undefined;
  };
  focusChanged(focus: boolean) {
    super.focusChanged(focus);
    if (!focus) this.close();
  }
  key(e: KeyboardEvent) {
    if (!this.popup) return super.key(e);
    if (e.key === 'Escape') return this.close();
    if (e.key === 'Enter') {
      e.preventDefault();
      this.props.onChange(iso(this.date));
      return this.close();
    }
    const move: Record<string, number> = { ArrowUp: -7, ArrowDown: 7, ArrowLeft: -1, ArrowRight: 1 };
    if (move[e.key]) {
      e.preventDefault();
      this.date.setDate(this.date.getDate() + move[e.key]);
      this.popup.paint();
    }
  }
  activate() {
    if (this.popup) return this.close();
    const t = theme(this.props);
    const initial = new Date(this.props.value + 'T12:00:00');
    this.date = Number.isFinite(initial.getTime()) ? initial : new Date();
    const day = (i: number) => {
      const d = new Date(this.date.getFullYear(), this.date.getMonth(), 1);
      d.setDate(i + 1 - ((d.getDay() + 6) % 7));
      return d;
    };
    this.popup = showPopup(this, {
      appearance: t.appearance,
      width: 284,
      height: 282,
      close: this.close,
      pick: (x, y) => {
        if (y < 46) {
          if (x < 52 || x > 232)
            this.date = new Date(this.date.getFullYear(), this.date.getMonth() + (x < 52 ? -1 : 1), 1);
        } else if (x >= 9 && x < 275 && y >= 72 && y < 276) {
          this.props.onChange(iso(day(Math.floor((y - 72) / 34) * 7 + Math.floor((x - 9) / 38))));
          this.close();
        }
      },
      draw: (c) => {
        panel(c, 284, 282, t.surface, t.border);
        c.textAlign = 'center';
        c.fillStyle = t.text;
        if (t.appearance === 'web') c.font = '600 14px system-ui, sans-serif';
        const english = this.props.locale === 'en';
        const month = english
          ? this.date.toLocaleDateString('en', { month: 'long', year: 'numeric' })
          : this.date.getFullYear() + ' 年 ' + (this.date.getMonth() + 1) + ' 月';
        drawText(c, month, 142, 24, 180);
        c.font = '20px system-ui';
        drawText(c, '‹', 24, 24);
        drawText(c, '›', 260, 24);
        c.fillStyle = t.muted;
        c.font = '12px system-ui';
        (english ? ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] : Array.from('一二三四五六日')).forEach(
          (d, i) => drawText(c, d, 28 + i * 38, 57)
        );
        for (let i = 0; i < 42; i++) {
          const d = day(i),
            x = 28 + (i % 7) * 38,
            y = 89 + Math.floor(i / 7) * 34,
            active = iso(d) === iso(this.date);
          if (active) {
            c.fillStyle = t.accent;
            c.beginPath();
            c.arc(x, y, 15, 0, 2 * Math.PI);
            c.fill();
          }
          c.fillStyle = active ? t.surface : d.getMonth() === this.date.getMonth() ? t.text : t.border;
          drawText(c, String(d.getDate()), x, y);
        }
      },
    });
  }
  render() {
    return (b: Brush) => {
      const { width: w, height: h } = this.config,
        t = theme(this.props);
      if (t.appearance === 'web') webField(b, this, t);
      else
        b.circleRect([1, 1, w - 2, h - 2, 8], {
          fillStyle: t.surface,
          strokeStyle: this.state.focused ? t.accent : t.border,
          lineWidth: this.PR,
        });
      brushLabel(
        b,
        this.PR,
        this.props.value ||
          this.props.placeholder ||
          (this.props.locale === 'en' ? 'Choose a date' : '选择日期'),
        [13, h / 2, w - 44],
        {
          fillStyle: this.props.value ? t.text : t.muted,
          font: t.font,
          textBaseline: 'middle',
        }
      );
      b.circleRect([w - 29, h / 2 - 7, 15, 14, 3], { strokeStyle: t.muted, lineWidth: this.PR * 1.4 });
      b.line([w - 29, h / 2 - 2, w - 14, h / 2 - 2], { strokeStyle: t.muted, lineWidth: this.PR });
      if (t.appearance === 'web')
        b.lines(
          [
            [w - 25, h / 2 - 9, w - 25, h / 2 - 5],
            [w - 18, h / 2 - 9, w - 18, h / 2 - 5],
          ],
          { strokeStyle: t.muted, lineWidth: this.PR * 1.4, lineCap: 'round' }
        );
    };
  }
}
