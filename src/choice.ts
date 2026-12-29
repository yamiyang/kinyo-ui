import { Brush } from 'muser';
import { Interactive } from './focus';
import { Styled, theme } from './theme';
import { showPopup, panel } from './popup';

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
class Dropdown<P extends ChoiceProps | MultiSelectProps | TimePickerProps> extends Interactive<P> {
  protected get items(): readonly Option[] {
    return 'options' in this.props ? this.props.options : [];
  }
  private popup?: ReturnType<typeof showPopup>;
  private highlight = 0;
  private top = 0;
  private selected(v: string) {
    const value = this.props.value;
    return typeof value === 'string' ? v === value : value.includes(v);
  }
  private close = () => {
    this.popup?.remove();
    this.popup = undefined;
    this.invalidate();
  };
  focusChanged(active: boolean) {
    super.focusChanged(active);
    if (!active && this.popup) this.close();
  }
  private choose(i: number) {
    const item = this.items[i];
    if (item === undefined) return;
    const { value, disabled } = option(item);
    if (disabled) return;
    if (typeof this.props.value === 'string') {
      this.close();
      (this.props as ChoiceProps).onChange(value);
    } else {
      const p = this.props as MultiSelectProps;
      p.onChange(p.value.includes(value) ? p.value.filter((v) => v !== value) : [...p.value, value]);
    }
  }
  private reveal(i: number) {
    this.highlight = i;
    this.top = Math.min(i, Math.max(this.top, i - 6));
    this.popup?.paint();
  }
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
  }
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
    this.popup = showPopup(this, {
      width: w,
      height: h,
      close: this.close,
      move: (_, y) => {
        if (y >= 6 && y < h - 6) this.highlight = index(y);
      },
      pick: (_, y) => {
        if (y >= 6 && y < h - 6) this.choose(index(y));
      },
      wheel: (delta) => {
        this.top = Math.max(0, Math.min(items.length - 7, this.top + Math.sign(delta)));
      },
      draw: (c) => {
        panel(c, w, h, t.surface, t.border);
        c.font = font;
        items.slice(this.top, this.top + 7).forEach((o, j) => {
          const y = 6 + j * step,
            selected = this.selected(o.value);
          if (this.top + j === this.highlight && !o.disabled) {
            c.fillStyle = t.soft;
            c.beginPath();
            c.roundRect(6, y, w - 12, step, 6);
            c.fill();
          }
          c.fillStyle = o.disabled ? t.muted : selected ? t.accent : t.text;
          c.globalAlpha = o.disabled ? 0.55 : 1;
          c.fillText(o.label, 15, y + step / 2, w - 48);
          if (selected) c.fillText('✓', w - 27, y + step / 2);
          c.globalAlpha = 1;
        });
        if (items.length > 7) {
          c.fillStyle = t.border;
          c.fillRect(w - 5, 6 + (this.top * (h - 12)) / items.length, 3, (7 * (h - 12)) / items.length);
        }
      },
    });
    this.invalidate();
  }
  render() {
    return (b: Brush) => {
      void this.state.revision;
      const { width: w, height: h } = this.config,
        t = theme(this.props);
      const labels = this.items
        .map(option)
        .filter((o) => this.selected(o.value))
        .map((o) => o.label);
      const sign = this.popup ? -1 : 1;
      const outline = this.state.focused || this.state.hover ? t.accent : t.border;
      b.circleRect([1, 1, w - 2, h - 2, 8], {
        fillStyle: this.props.disabled ? t.soft : t.surface,
        strokeStyle: outline,
        lineWidth: this.PR,
      });
      b.text(
        labels.join(this.props.locale === 'en' ? ', ' : '、') ||
          this.props.placeholder ||
          (this.props.locale === 'en' ? 'Choose an option' : '请选择'),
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
        { strokeStyle: t.muted, lineCap: 'round', lineWidth: this.PR * 1.6 }
      );
      this.popup?.paint();
    };
  }
}
export class Select extends Dropdown<ChoiceProps> {}
export class MultiSelect extends Dropdown<MultiSelectProps> {}

abstract class Group extends Interactive<ChoiceProps> {
  activate(x: number) {
    const options = this.props.options;
    const raw = options[Math.floor((x / this.config.width) * options.length)];
    if (raw !== undefined && !option(raw).disabled) this.props.onChange(option(raw).value);
  }
  key(e: KeyboardEvent) {
    const options = this.props.options.map(option).filter((o) => !o.disabled);
    if (!options.length) return;
    if (['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(e.key)) {
      e.preventDefault();
      const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
      this.props.onChange(
        options[(options.findIndex((o) => o.value === this.props.value) + options.length + step) % options.length]
          .value
      );
    } else super.key(e);
  }
  abstract kind: 'radio' | 'tabs' | 'segments';
  render() {
    return (b: Brush) => {
      const t = theme(this.props),
        { width: w, height: h } = this.config;
      const width = w / this.props.options.length;
      if (this.kind === 'segments') b.circleRect([0, 0, w, h, 9], { fillStyle: t.soft });
      if (this.kind === 'tabs') b.rect([0, h - 1, w, 1], { fillStyle: t.border });
      this.props.options.map(option).forEach(({ value, label, disabled }, i) => {
        const selected = value === this.props.value,
          x = i * width;
        const color = selected ? t.accent : t.muted;
        if (this.kind === 'radio') {
          b.circle([x + 11, h / 2, 8], { strokeStyle: selected ? t.accent : t.border, lineWidth: this.PR * 1.6 });
          if (selected) b.circle([x + 11, h / 2, 4.5], { fillStyle: t.accent });
        } else if (this.kind === 'tabs') {
          if (selected) b.rect([x, h - 2, width, 2], { fillStyle: t.accent });
        } else if (selected) b.circleRect([x + 3, 3, width - 6, h - 6, 6], { fillStyle: t.surface });
        const radio = this.kind === 'radio';
        b.text(label, [x + (radio ? 26 : width / 2), h / 2, width - (radio ? 29 : 9)], {
          font: t.font,
          fillStyle: color,
          textBaseline: 'middle',
          textAlign: radio ? 'left' : 'center',
          globalAlpha: disabled || this.props.disabled ? 0.5 : 1,
        });
      });
    };
  }
}
export class RadioGroup extends Group {
  kind = 'radio' as const;
}
export class Tabs extends Group {
  kind = 'tabs' as const;
}
export class Segmented extends Group {
  kind = 'segments' as const;
}

export class TimePicker extends Dropdown<TimePickerProps> {
  protected get items() {
    const step = Math.max(1, Math.floor(this.props.minuteStep ?? 30));
    const result: string[] = [];
    for (let i = 0; i < 1440; i += step)
      result.push(String(Math.floor(i / 60)).padStart(2, '0') + ':' + String(i % 60).padStart(2, '0'));
    return result;
  }
}
