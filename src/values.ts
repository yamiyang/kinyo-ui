import { component, type LayerScope, type LayerSurface } from 'motmot/runtime';

import { behavior } from './behavior';
import { useInteractive, type Interactive } from './focus';
import { brushLabel, drawText } from 'motmot-text';
import { Brush } from 'motmot/core';
import { Styled, theme } from './theme';
import { Drag } from './drag';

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
function useNumeric<P extends NumericProps = NumericProps>(scope: LayerScope<P>) {
  const base = useInteractive(scope);
  const previousKey = base.key.bind(base);
  const ui = behavior(base, {
    get min() {
      return this.props.min ?? 0;
    },
    get max(): number {
      return Math.max(this.min, this.props.max ?? 100);
    },
    get step() {
      return Math.max(Number.EPSILON, this.props.step ?? 1);
    },
    choose(n: number) {
      const next = this.min + Math.round((n - this.min) / this.step) * this.step;
      const clamped = Math.min(this.max, Math.max(this.min, +next.toPrecision(12)));
      if (clamped !== this.props.value) this.props.onChange(clamped);
    },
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
      } else previousKey(e);
    },
  });
  return ui;
}

export const InputNumberLayer = /* @__PURE__ */ component<NumericProps>(
  'layer',
  (scope) => {
    const ui = behavior(useNumeric(scope), {
      activate(x: number) {
        if (x < 40 || x > this.config.width - 40)
          this.choose(this.props.value + (x < 40 ? -1 : 1) * this.step);
      },
    });
    return (b: Brush) => {
      const t = theme(ui.props),
        { width: w, height: h } = ui.config;
      const web = t.appearance === 'web';
      if (web) webField(b, ui, t);
      else
        b.circleRect([1, 1, w - 2, h - 2, 8], {
          fillStyle: t.surface,
          strokeStyle: ui.focused ? t.accent : t.border,
          lineWidth: ui.PR,
        });
      const pad = web ? Math.min(10, h / 4) : 2;
      for (const x of [40, w - 40]) b.rect([x, pad, 1, h - 2 * pad], { fillStyle: t.border });
      const p = ui.props.value;
      for (const [i, label] of ['−', String(p), '+'].entries())
        brushLabel(b, ui.PR, label, [[20, w / 2, w - 20][i], h / 2], {
          textAlign: 'center',
          textBaseline: 'middle',
          font: i === 1 ? t.font : '18pr system-ui',
          fillStyle: (i === 0 && p <= ui.min) || (i === 2 && p >= ui.max) ? t.border : t.text,
        });
    };
  },
  { focusable: true, width: 160, height: 40 }
);
export type InputNumber = Interactive<NumericProps>;
export const InputNumber = InputNumberLayer.surface as LayerSurface<InputNumber>;

export function useRangeControl<P extends NumericProps = NumericProps>(scope: LayerScope<P>) {
  const base = useNumeric(scope);
  const drag: Drag = new Drag(base);
  const ui = behavior(base, {
    drag,
    press(x: number, y = scope.node.config.height / 2) {
      this.drag.start(x, y);
    },
    get ratio() {
      return Math.max(0, Math.min(1, (this.props.value - this.min) / (this.max - this.min || 1)));
    },
    position() {
      return this.spring('value', this.ratio, 27, this.drag.active);
    },
    activate(x: number, _y = 0) {
      this.choose(this.min + ((x - 10) / (this.config.width - 20)) * (this.max - this.min));
    },
  });
  scope.onMount(() => {
    ui.drag.mount();
  });
  scope.onCleanup(() => {
    ui.drag.destroy();
  });
  return ui;
}

export const SliderLayer = /* @__PURE__ */ component<NumericProps>(
  'layer',
  (scope) => {
    const ui = useRangeControl(scope);
    return (b: Brush) => {
      const t = theme(ui.props),
        w = ui.config.width - 20,
        y = ui.config.height / 2;
      const x = w * ui.ratio;
      const active = !ui.props.disabled && (ui.focused || ui.drag.active);
      const radius = ui.spring('thumb', ui.drag.active ? 8 : ui.hovered ? 7.5 : 7, 40);
      b.circleRect([10, y - 3, w, 6, 3], { fillStyle: t.border });
      if (x > 0) b.circleRect([10, y - 3, x, 6, 3], { fillStyle: t.accent });
      if (active) b.circle([x + 10, y, 11], { fillStyle: t.accent, globalAlpha: 0.12 });
      if (t.appearance === 'web') {
        b.circle([x + 10, y, radius + 1.2], {
          fillStyle: t.surface,
          shadowColor: 'rgba(16,24,40,0.22)',
          shadowBlur: 3 * ui.PR,
          shadowOffsetY: ui.PR,
        });
        b.circle([x + 10, y, radius - 1], { fillStyle: t.accent });
      } else
        b.circle([x + 10, y, radius], {
          fillStyle: t.surface,
          strokeStyle: t.accent,
          lineWidth: ui.PR * 2.4,
        });
    };
  },
  { focusable: true, width: 180, height: 36 }
);
export type Slider = Interactive<NumericProps>;
export const Slider = SliderLayer.surface as LayerSurface<Slider>;

export const RateLayer = /* @__PURE__ */ component<NumericProps>(
  'layer',
  (scope) => {
    const ui = behavior(useNumeric(scope), {
      get max(): number {
        return this.props.max ?? 5;
      },
      activate(x: number) {
        this.choose(Math.floor((x / this.config.width) * this.max) + 1);
      },
    });
    return (b: Brush) => {
      const t = theme(ui.props),
        w = ui.config.width / ui.max;
      for (let i = 0; i < ui.max; i++)
        brushLabel(b, ui.PR, '★', [w * (i + 0.5), ui.config.height / 2], {
          font: Math.min(w - 3, ui.config.height - 4) + 'pr system-ui',
          textAlign: 'center',
          textBaseline: 'middle',
          fillStyle: i < ui.props.value ? t.accent : t.border,
        });
    };
  },
  { focusable: true, width: 150, height: 36 }
);
export type Rate = Interactive<NumericProps>;
export const Rate = RateLayer.surface as LayerSurface<Rate>;

export const PaginationLayer = /* @__PURE__ */ component<PageProps>(
  'layer',
  (scope) => {
    const ui = behavior(useNumeric(scope), {
      get min() {
        return 1;
      },
      get max(): number {
        return Math.max(1, this.props.total);
      },
      pages() {
        const start = Math.max(1, Math.min(this.max - 4, this.props.value - 2));
        return Array.from({ length: Math.min(5, this.max) }, (_, i) => start + i);
      },
      activate(x: number) {
        const pages = this.pages(),
          i = Math.floor((x / this.config.width) * (pages.length + 2));
        this.choose(
          i === 0 ? this.props.value - 1 : i > pages.length ? this.props.value + 1 : pages[i - 1]
        );
      },
    });
    return (b: Brush) => {
      const t = theme(ui.props),
        pages = ui.pages(),
        w = ui.config.width / (pages.length + 2),
        h = ui.config.height;
      ['‹', ...pages, '›'].forEach((v, i) => {
        const active = ui.props.value === v;
        if (active) b.circleRect([w * i + 2, 2, w - 4, h - 4, 7], { fillStyle: t.accent });
        brushLabel(b, ui.PR, String(v), [(i + 0.5) * w, h / 2], {
          textBaseline: 'middle',
          textAlign: 'center',
          font: typeof v === 'number' ? t.font : '21pr system-ui',
          fillStyle: active ? t.surface : t.text,
        });
      });
    };
  },
  { focusable: true, width: 300, height: 40 }
);
export type Pagination = Interactive<PageProps>;
export const Pagination = PaginationLayer.surface as LayerSurface<Pagination>;

export interface ColorProps extends Styled {
  value: string;
  colors: readonly string[];
  onChange: (color: string) => void;
}

export const ColorPickerLayer = /* @__PURE__ */ component<ColorProps>(
  'layer',
  (scope) => {
    const base = useInteractive(scope);
    const previousKey = base.key.bind(base);
    const ui = behavior(base, {
      activate(x: number) {
        const color = this.props.colors[Math.floor((x / this.config.width) * this.props.colors.length)];
        if (color) this.props.onChange(color);
      },
      key(e: KeyboardEvent) {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          const c = this.props.colors,
            n = c.length;
          e.preventDefault();
          if (n)
            this.props.onChange(
              c[(c.indexOf(this.props.value) + n + (e.key === 'ArrowLeft' ? -1 : 1)) % n]
            );
        } else previousKey(e);
      },
    });
    return (b: Brush) => {
      const w = ui.config.width / ui.props.colors.length,
        y = ui.config.height / 2,
        r = Math.min(w / 2 - 4, y - 4);
      ui.props.colors.forEach((color, i) => {
        const x = (i + 0.5) * w;
        b.circle([x, y, r], { fillStyle: color });
        if (color === ui.props.value)
          b.circle([x, y, r + 2.6], { strokeStyle: color, lineWidth: 1.6 * ui.PR });
      });
    };
  },
  { focusable: true, width: 140, height: 40 }
);
export type ColorPicker = Interactive<ColorProps>;
export const ColorPicker = ColorPickerLayer.surface as LayerSurface<ColorPicker>;

export interface DatePickerProps extends Styled {
  value: string;
  onChange: (isoDate: string) => void;
  placeholder?: string;
}
const iso = (d: Date) =>
  [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join(
    '-'
  );

export const DatePickerLayer = /* @__PURE__ */ component<DatePickerProps>(
  'layer',
  (scope) => {
    const base = useInteractive(scope);
    const previousKey = base.key.bind(base);
    const previousFocusChanged = base.focusChanged.bind(base);
    const ui = behavior(base, {
      popup: undefined as ReturnType<typeof showPopup> | undefined,
      date: new Date(),
      close() {
        this.popup?.remove();
        this.popup = undefined;
      },
      focusChanged(focus: boolean) {
        previousFocusChanged(focus);
        if (!focus) this.close();
      },
      key(e: KeyboardEvent) {
        if (!this.popup) return previousKey(e);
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
      },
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
      },
    });
    ui.close = ui.close.bind(ui);
    return (b: Brush) => {
      const { width: w, height: h } = ui.config,
        t = theme(ui.props);
      if (t.appearance === 'web') webField(b, ui, t);
      else
        b.circleRect([1, 1, w - 2, h - 2, 8], {
          fillStyle: t.surface,
          strokeStyle: ui.focused ? t.accent : t.border,
          lineWidth: ui.PR,
        });
      brushLabel(
        b,
        ui.PR,
        ui.props.value || ui.props.placeholder || (ui.props.locale === 'en' ? 'Choose a date' : '选择日期'),
        [13, h / 2, w - 44],
        {
          fillStyle: ui.props.value ? t.text : t.muted,
          font: t.font,
          textBaseline: 'middle',
        }
      );
      b.circleRect([w - 29, h / 2 - 7, 15, 14, 3], { strokeStyle: t.muted, lineWidth: ui.PR * 1.4 });
      b.line([w - 29, h / 2 - 2, w - 14, h / 2 - 2], { strokeStyle: t.muted, lineWidth: ui.PR });
      if (t.appearance === 'web')
        b.lines(
          [
            [w - 25, h / 2 - 9, w - 25, h / 2 - 5],
            [w - 18, h / 2 - 9, w - 18, h / 2 - 5],
          ],
          { strokeStyle: t.muted, lineWidth: ui.PR * 1.4, lineCap: 'round' }
        );
    };
  },
  { focusable: true, width: 200, height: 40 }
);
export type DatePicker = Interactive<DatePickerProps>;
export const DatePicker = DatePickerLayer.surface as LayerSurface<DatePicker>;
