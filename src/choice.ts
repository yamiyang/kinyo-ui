import { component, type LayerScope, type LayerSurface } from 'motmot/runtime';

import { behavior } from './behavior';
import { useInteractive, type Interactive } from './focus';
import { brushLabel, drawText } from 'motmot-text';
import { Brush } from 'motmot/core';

import { Styled, theme } from './theme';
import { showPopup, panel, webField } from './popup';

export type Option = string | { label: string; value: string; disabled?: boolean };
export interface ChoiceProps extends Styled {
  value: string;
  options: readonly Option[];
  onChange: (value: string) => void;
  placeholder?: string;
}
export interface MultiSelectProps extends Styled {
  value: readonly string[];
  options: readonly Option[];
  onChange: (value: string[]) => void;
  placeholder?: string;
}
export const option = (o: Option) => (typeof o === 'string' ? { value: o, label: o, disabled: false } : o);
const font = '14px system-ui';
const step = 36;

export interface TimePickerProps extends Styled {
  value: string;
  onChange: (time: string) => void;
  placeholder?: string;
  minuteStep?: number;
}
function useDropdown<P extends ChoiceProps | MultiSelectProps | TimePickerProps>(scope: LayerScope<P>) {
  const base = useInteractive(scope);
  const previousFocusChanged = base.focusChanged.bind(base);
  const ui = behavior(base, {
    get items(): readonly Option[] {
      return 'options' in this.props ? this.props.options : [];
    },
    popup: undefined as ReturnType<typeof showPopup> | undefined,
    exiting: undefined as ReturnType<typeof showPopup> | undefined,
    highlight: 0,
    top: 0,
    selected(v: string) {
      const value = this.props.value;
      return typeof value === 'string' ? v === value : value.includes(v);
    },
    close() {
      if (!this.popup) return;
      this.exiting = this.popup;
      this.popup = undefined;
      this.exiting.hide();
      this.invalidate();
    },
    focusChanged(active: boolean) {
      previousFocusChanged(active);
      if (!active && this.popup) this.close();
    },
    choose(i: number) {
      const item = this.items[i];
      if (item === undefined) return;
      const { value, disabled } = option(item);
      if (disabled) return;
      this.highlight = i;
      if (typeof this.props.value === 'string') {
        this.close();
        (this.props as ChoiceProps).onChange(value);
      } else {
        const p = this.props as MultiSelectProps;
        p.onChange(p.value.includes(value) ? p.value.filter((v) => v !== value) : [...p.value, value]);
      }
    },
    reveal(i: number) {
      this.highlight = i;
      this.top = Math.min(i, Math.max(this.top, i - 6));
      this.popup?.paint();
    },
    key(e: KeyboardEvent) {
      const n = this.items.length;
      if (!n) return;
      if (e.key === 'Escape') {
        this.close();
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        return this.popup ? this.choose(this.highlight) : this.activate();
      }
      if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
        e.preventDefault();
        if (!this.popup) this.activate();
        const d = e.key === 'ArrowUp' || e.key === 'End' ? -1 : 1;
        let i = e.key === 'Home' ? -1 : e.key === 'End' ? n : this.highlight;
        for (let k = 0; k < n; k++) {
          i = (i + d + n) % n;
          if (!option(this.items[i]).disabled) break;
        }
        this.reveal(i);
      }
    },
    activate() {
      if (this.popup) return this.close();
      const items = this.items.map(option);
      if (!items.length) return;
      this.highlight = Math.max(
        0,
        items.findIndex((o) => this.selected(o.value))
      );
      this.top = Math.max(0, this.highlight - 6);
      const w = Math.max(130, this.config.width),
        h = Math.min(7, items.length) * step + 12;
      const index = (y: number) => this.top + Math.floor((y - 6) / step);
      const t = theme(this.props);
      const web = t.appearance === 'web';
      // Popup coordinates already include the display scale.
      const menuFont = web ? t.font.replace(/([\d.]+)pr\b/g, '$1px') : font;
      // A quick second click reverses the reveal at its current height.
      const from = this.exiting?.phase ?? 0;
      this.exiting?.remove();
      this.exiting = undefined;
      let snap = true;
      this.popup = showPopup(this, {
        appearance: t.appearance,
        reveal: {
          enabled: () => this.animated,
          from,
          onHidden: () => {
            this.exiting = undefined;
          },
        },
        width: w,
        height: h,
        close: this.close,
        move: (_, y) => {
          if (y >= 6 && y < h - 6 && !items[index(y)].disabled) this.highlight = index(y);
        },
        pick: (_, y) => {
          if (y >= 6 && y < h - 6) this.choose(index(y));
        },
        wheel: (delta) => {
          const row = this.highlight - this.top;
          this.top = Math.max(0, Math.min(items.length - 7, this.top + Math.sign(delta)));
          this.highlight = this.top + row;
        },
        draw: (c, visible, above) => {
          const row = this.highlight - this.top;
          // The leading and trailing edges ease independently, as in Segmented.
          // Limit stretch on long jumps so the band always indicates one row.
          const lead = this.spring('menuLead', row, 30, snap);
          const trail = this.spring('menuTrail', row, 18, snap);
          snap = false;
          const center = 6 + step * ((lead + trail) / 2 + 0.5);
          const half = step / 2 + Math.min(4, (step * Math.abs(lead - trail)) / 2);
          if (visible <= 2) return;
          const y0 = above ? h - visible : 0;
          c.save();
          c.translate(0, y0);
          panel(c, w, visible, t.surface, t.border);
          c.restore();
          if (visible < h) {
            c.beginPath();
            c.roundRect(1, y0 + 1, w - 2, visible - 2, 9);
            c.clip();
          }
          c.textBaseline = 'middle';
          c.font = menuFont;
          if (items[this.highlight] && !items[this.highlight].disabled) {
            c.fillStyle = t.soft;
            c.beginPath();
            c.roundRect(6, center - half, w - 12, half * 2, 6);
            c.fill();
          }
          items.slice(this.top, this.top + 7).forEach((o, j) => {
            const y = 6 + j * step,
              selected = this.selected(o.value);
            c.fillStyle = o.disabled ? t.muted : selected ? t.accent : t.text;
            // Fade the edge row only once its text fits inside the moving panel.
            const clearance = Math.min(y + step / 2 - y0, y0 + visible - y - step / 2);
            if (clearance <= 9) return;
            c.globalAlpha = (o.disabled ? 0.55 : 1) * Math.min(1, (clearance - 9) / 9);
            drawText(c, o.label, 15, y + step / 2, w - 48);
            if (selected && web) {
              const mid = y + step / 2;
              c.strokeStyle = c.fillStyle;
              c.lineWidth = 1.8;
              c.lineCap = c.lineJoin = 'round';
              c.beginPath();
              c.moveTo(w - 29, mid);
              c.lineTo(w - 25, mid + 4);
              c.lineTo(w - 17, mid - 4);
              c.stroke();
            } else if (selected) drawText(c, '✓', w - 27, y + step / 2);
            c.globalAlpha = 1;
          });
          if (items.length > 7) {
            c.fillStyle = t.border;
            c.fillRect(w - 5, 6 + (this.top * (h - 12)) / items.length, 3, (7 * (h - 12)) / items.length);
          }
        },
      });
      this.invalidate();
    },
  });
  ui.close = ui.close.bind(ui);
  scope.onCleanup(() => {
    ui.popup?.remove();
    ui.exiting?.remove();
    ui.popup = ui.exiting = undefined;
  });
  const paint = (b: Brush) => {
    const { width: w, height: h } = ui.config,
      t = theme(ui.props);
    const labels = ui.items
      .map(option)
      .filter((o) => ui.selected(o.value))
      .map((o) => o.label);
    const open = ui.spring('arrow', ui.popup ? 1 : 0, 38);
    const sign = 1 - 2 * open;
    if (t.appearance === 'web') webField(b, ui, t);
    else
      b.circleRect([1, 1, w - 2, h - 2, 8], {
        fillStyle: ui.props.disabled ? t.soft : t.surface,
        strokeStyle: ui.focused || ui.hovered ? t.accent : t.border,
        lineWidth: ui.PR,
      });
    brushLabel(
      b,
      ui.PR,
      labels.join(ui.props.locale === 'en' ? ', ' : '、') ||
        ui.props.placeholder ||
        (ui.props.locale === 'en' ? 'Choose an option' : '请选择'),
      [13, h / 2, w - 52],
      {
        font: t.font,
        fillStyle: labels.length ? t.text : t.muted,
        textBaseline: 'middle',
      }
    );
    b.lines(
      [
        [w - 24, h / 2 - 2 * sign, w - 19, h / 2 + 3 * sign],
        [w - 19, h / 2 + 3 * sign, w - 14, h / 2 - 2 * sign],
      ],
      { strokeStyle: t.muted, lineCap: 'round', lineWidth: ui.PR * 1.6 }
    );
    ui.popup?.paint();
  };
  return { ui, paint };
}

export const SelectLayer = /* @__PURE__ */ component<ChoiceProps>(
  'layer',
  (scope) => {
    return useDropdown(scope).paint;
  },
  { focusable: true, width: 180, height: 40 }
);
export type Select = Interactive<ChoiceProps>;
export const Select = SelectLayer.surface as LayerSurface<Select>;

export const MultiSelectLayer = /* @__PURE__ */ component<MultiSelectProps>(
  'layer',
  (scope) => {
    return useDropdown(scope).paint;
  },
  { focusable: true, width: 220, height: 40 }
);
export type MultiSelect = Interactive<MultiSelectProps>;
export const MultiSelect = MultiSelectLayer.surface as LayerSurface<MultiSelect>;

function useGroup(scope: LayerScope<ChoiceProps>) {
  const base = useInteractive(scope);
  const previousKey = base.key.bind(base);
  const contract = base as typeof base & { kind: 'radio' | 'tabs' | 'segments' | 'magnetic' };
  const ui = behavior(contract, {
    activate(x: number) {
      const options = this.props.options;
      const raw = options[Math.floor((x / this.config.width) * options.length)];
      if (raw !== undefined && !option(raw).disabled) this.props.onChange(option(raw).value);
    },
    key(e: KeyboardEvent) {
      const options = this.props.options.map(option).filter((o) => !o.disabled);
      if (!options.length) return;
      if (['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(e.key)) {
        e.preventDefault();
        const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
        this.props.onChange(
          options[
            (options.findIndex((o) => o.value === this.props.value) + options.length + step) %
              options.length
          ].value
        );
      } else previousKey(e);
    },
  });
  const paint = (b: Brush) => {
    const t = theme(ui.props),
      { width: w, height: h } = ui.config;
    const options = ui.props.options.map(option);
    if (!options.length) return;
    const width = w / options.length;
    const index = options.findIndex((o) => o.value === ui.props.value);
    const magnetic = ui.kind === 'magnetic';
    let highlight: [number, number, number, number, number] | undefined;
    const radius = magnetic ? h / 2 : 9;
    const surface = ui.kind === 'segments' || magnetic;
    if (surface) b.circleRect([0, 0, w, h, radius], { fillStyle: t.soft });
    if (ui.kind === 'tabs') b.rect([0, h - 1, w, 1], { fillStyle: t.border });
    if (ui.kind !== 'radio') {
      const lead = ui.spring('lead', Math.max(0, index), 30, index < 0);
      const trail = ui.spring('tail', Math.max(0, index), magnetic ? 15 : 18, index < 0);
      if (index >= 0) {
        const left = Math.min(options.length - 1, Math.max(0, Math.min(lead, trail))) * width;
        const right = Math.min(options.length, Math.max(lead, trail) + 1) * width;
        if (surface) {
          highlight = [left + 3, 3, right - left - 6, h - 6, radius - 3];
          b.circleRect(highlight, { fillStyle: magnetic ? t.accent : t.surface });
        } else {
          b.rect([left, h - 2, right - left, 2], { fillStyle: t.accent });
        }
      }
    }
    const paintOptions = (ink?: string) =>
      options.forEach(({ value, label, disabled }, i) => {
        const selected = value === ui.props.value,
          x = i * width;
        const color = magnetic ? t.text : selected ? t.accent : t.muted;
        if (ui.kind === 'radio') {
          b.circle([x + 11, h / 2, 8], {
            strokeStyle: selected ? t.accent : t.border,
            lineWidth: ui.PR * 1.6,
          });
          const dot = ui.spring('radio' + i, selected ? 1 : 0, 30);
          if (dot) b.circle([x + 11, h / 2, 4.5 * dot], { fillStyle: t.accent });
        }
        const radio = ui.kind === 'radio';
        brushLabel(b, ui.PR, label, [x + (radio ? 26 : width / 2), h / 2, width - (radio ? 29 : 9)], {
          font: t.font,
          fillStyle: ink ?? color,
          textBaseline: 'middle',
          textAlign: radio ? 'left' : 'center',
          globalAlpha: disabled || ui.props.disabled ? 0.5 : 1,
        });
      });
    paintOptions();
    if (magnetic && highlight) {
      // Clip the second ink pass to the moving pill, including partial glyphs.
      const [x, y, width, height, r] = highlight;
      const c = b.ctx,
        pr = ui.PR;
      c.save();
      c.beginPath();
      c.roundRect(x * pr, y * pr, width * pr, height * pr, r * pr);
      c.clip();
      paintOptions(t.surface);
      c.restore();
    }
  };
  return { ui, paint };
}

export const RadioGroupLayer = /* @__PURE__ */ component<ChoiceProps>(
  'layer',
  (scope) => {
    const { ui: base, paint: paintBase } = useGroup(scope);
    base.kind = 'radio';
    return paintBase;
  },
  { focusable: true, width: 268, height: 38 }
);
export type RadioGroup = Interactive<ChoiceProps>;
export const RadioGroup = RadioGroupLayer.surface as LayerSurface<RadioGroup>;

export const TabsLayer = /* @__PURE__ */ component<ChoiceProps>(
  'layer',
  (scope) => {
    const { ui: base, paint: paintBase } = useGroup(scope);
    base.kind = 'tabs';
    return paintBase;
  },
  { focusable: true, width: 320, height: 44 }
);
export type Tabs = Interactive<ChoiceProps>;
export const Tabs = TabsLayer.surface as LayerSurface<Tabs>;

export const MagneticTabsLayer = /* @__PURE__ */ component<ChoiceProps>(
  'layer',
  (scope) => {
    const { ui: base, paint: paintBase } = useGroup(scope);
    base.kind = 'magnetic';
    return paintBase;
  },
  { focusable: true, width: 320, height: 44 }
);
export type MagneticTabs = Interactive<ChoiceProps>;
export const MagneticTabs = MagneticTabsLayer.surface as LayerSurface<MagneticTabs>;

export const SegmentedLayer = /* @__PURE__ */ component<ChoiceProps>(
  'layer',
  (scope) => {
    const { ui: base, paint: paintBase } = useGroup(scope);
    base.kind = 'segments';
    return paintBase;
  },
  { focusable: true, width: 260, height: 40 }
);
export type Segmented = Interactive<ChoiceProps>;
export const Segmented = SegmentedLayer.surface as LayerSurface<Segmented>;

export const TimePickerLayer = /* @__PURE__ */ component<TimePickerProps>(
  'layer',
  (scope) => {
    const { ui: base, paint: paintBase } = useDropdown(scope);
    const ui = behavior(base, {
      get items() {
        const step = Math.max(1, Math.floor(this.props.minuteStep ?? 30));
        const result: string[] = [];
        for (let i = 0; i < 1440; i += step)
          result.push(String(Math.floor(i / 60)).padStart(2, '0') + ':' + String(i % 60).padStart(2, '0'));
        return result;
      },
    });
    return paintBase;
  },
  { focusable: true, width: 160, height: 40 }
);
export type TimePicker = Interactive<TimePickerProps>;
export const TimePicker = TimePickerLayer.surface as LayerSurface<TimePicker>;
