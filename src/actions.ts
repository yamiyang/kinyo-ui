import { component, type LayerScope, type LayerSurface } from 'motmot/runtime';

import { behavior } from './behavior';
import { useInteractive, type Interactive } from './focus';
import type { Brush } from 'motmot/core';
import { brushLabel, drawText, layoutText, metrics } from 'motmot-text';
import { option, type Option } from './choice';

import { panel, type Popup, showPopup, webField } from './popup';
import { type Styled, type Theme, theme } from './theme';

export interface MenuProps extends Styled {
  options: readonly Option[];
  value: string;
  onChange: (value: string) => void;
}

function next(items: readonly Option[], start: number, direction: number) {
  const n = items.length;
  for (let i = 0; i < n; i++) {
    start = (start + direction + n) % n;
    if (!option(items[start]).disabled) return start;
  }
  return -1;
}

/** Controlled horizontal navigation. The underline follows the committed route. */

export const MenuLayer = /* @__PURE__ */ component<MenuProps>(
  'layer',
  (scope) => {
    const base = useInteractive(scope);
    const previousKey = base.key.bind(base);
    const ui = behavior(base, {
      hover: -1,
      get interactive() {
        return !this.props.disabled && this.props.options.some((item: Option) => !option(item).disabled);
      },
      index(x: number) {
        return Math.floor((x / this.config.width) * this.props.options.length);
      },
      select(index: number) {
        const raw = this.props.options[index];
        if (raw === undefined || this.props.disabled) return;
        const item = option(raw);
        if (!item.disabled && item.value !== this.props.value) this.props.onChange(item.value);
      },
      activate(x: number) {
        this.select(this.index(x));
      },
      key(e: KeyboardEvent) {
        const { options, value } = this.props;
        const selected = options.findIndex((item) => option(item).value === value);
        if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
          e.preventDefault();
          const dir = e.key === 'ArrowLeft' || e.key === 'End' ? -1 : 1;
          const reset = selected < 0 || e.key === 'Home' || e.key === 'End';
          this.select(next(options, reset ? (dir > 0 ? -1 : 0) : selected, dir));
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (selected < 0 || option(options[selected]).disabled) this.select(next(options, -1, 1));
        } else previousKey(e);
      },
    });
    scope.onMount(() => {
      ui.addEventListener('mousemove', ({ x }) => {
        const index = ui.index(x);
        if (ui.hover === index) return;
        ui.hover = index;
        ui.invalidate();
      });
      ui.addEventListener('out', () => {
        ui.hover = -1;
      });
    });
    return (b: Brush) => {
      const t = theme(ui.props);
      const { options, value, disabled } = ui.props;
      const { width, height } = ui.config;
      if (!options.length) return;
      const span = width / options.length;
      const selected = options.findIndex((item) => option(item).value === value);
      const focus = selected < 0 || option(options[selected]).disabled ? next(options, -1, 1) : selected;
      const index = ui.spring('selected', selected, 30, selected < 0);
      b.rect([0, height - 1, width, 1], { fillStyle: t.border });
      options.forEach((raw, i) => {
        const item = option(raw);
        const active = i === selected;
        const muted = disabled || item.disabled;
        if (
          span > 4 &&
          height > 7 &&
          !muted &&
          ((ui.hovered && ui.hover === i) || (ui.focused && focus === i))
        ) {
          b.circleRect([i * span + 2, 2, span - 4, height - 7, 7], { fillStyle: t.soft });
        }
        brushLabel(b, ui.PR, item.label, [(i + 0.5) * span, height / 2, span - 12], {
          font: t.font,
          textBaseline: 'middle',
          textAlign: 'center',
          fillStyle: muted ? t.muted : active ? t.accent : t.text,
          globalAlpha: muted ? 0.55 : 1,
        });
      });
      if (selected >= 0)
        b.circleRect([(index + 0.15) * span, height - 3, 0.7 * span, 3, 1.5], {
          fillStyle: t.accent,
          globalAlpha: disabled ? 0.45 : 1,
        });
    };
  },
  { focusable: true, width: 220, height: 240 }
);
export type Menu = Interactive<MenuProps>;
export const Menu = MenuLayer.surface as LayerSurface<Menu>;

export interface DropdownProps extends Styled {
  text: string;
  options: readonly Option[];
  onSelect: (value: string) => void;
}
export interface PopconfirmProps extends Styled {
  text: string;
  title: string;
  onConfirm: () => void;
  onCancel?: () => void;
  confirmText?: string;
  cancelText?: string;
}
export interface PopoverProps extends Styled {
  text: string;
  title: string;
  content: string;
}

interface Content extends Pick<Popup, 'width' | 'height' | 'pick' | 'move' | 'wheel'> {
  draw: (c: CanvasRenderingContext2D, t: Theme) => void;
  key?: (key: string) => boolean;
  stale: () => boolean;
}

const font = (t: Theme) => t.font.replace(/([\d.]+)pr\b/g, '$1px');
const submit = (key: string) => key === 'Enter' || key === ' ';

function usePopupTrigger<P extends Styled & { text: string }>(scope: LayerScope<P>) {
  const base = useInteractive(scope);
  const previousKey = base.key.bind(base);
  const previousFocusChanged = base.focusChanged.bind(base);
  const contract = base as typeof base & { createContent(last: boolean): Content };
  const ui = behavior(contract, {
    popup: undefined as ReturnType<typeof showPopup> | undefined,
    exiting: undefined as ReturnType<typeof showPopup> | undefined,
    content: undefined as Content | undefined,
    arrow: false as boolean,
    close() {
      if (!this.popup) return;
      this.exiting = this.popup;
      this.popup = this.content = undefined;
      this.exiting.hide();
      this.invalidate();
    },
    remove() {
      this.popup?.remove();
      this.exiting?.remove();
      this.popup = this.exiting = this.content = undefined;
    },
    focusChanged(active: boolean) {
      previousFocusChanged(active);
      if (!active) this.close();
    },
    key(e: KeyboardEvent) {
      if (submit(e.key) && e.repeat) return e.preventDefault();
      if (this.popup && (e.key === 'Escape' || this.content?.key?.(e.key))) {
        e.preventDefault();
        if (e.key === 'Escape') this.close();
        this.popup?.paint();
      } else if (!this.popup && this.arrow && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
        e.preventDefault();
        this.open(e.key === 'ArrowUp');
      } else previousKey(e);
    },
    activate() {
      if (this.popup) this.close();
      else this.open(false);
    },
    open(last: boolean) {
      if (this.disposed || !this.host || !this.interactive) return;
      const from = this.exiting?.phase ?? 0;
      this.remove();
      const content = this.createContent(last);
      this.content = content;
      const { width, height } = content;
      this.popup = showPopup(this, {
        width,
        height,
        move: content.move,
        wheel: content.wheel,
        appearance: theme(this.props).appearance,
        reveal: {
          enabled: () => this.animated,
          from,
          onHidden: () => {
            this.exiting = undefined;
          },
        },
        close: this.close,
        pick: (x, y) => {
          if (this.content === content && this.interactive && !content.stale()) content.pick(x, y);
        },
        draw: (c, visible, above) => {
          if (visible <= 2) return;
          const t = theme(this.props);
          const y = above ? height - visible : 0;
          c.save();
          c.translate(0, y);
          panel(c, width, visible, t.surface, t.border);
          c.restore();
          c.beginPath();
          c.roundRect(1, y + 1, width - 2, visible - 2, 9);
          c.clip();
          c.font = font(t);
          c.textBaseline = 'middle';
          content.draw(c, t);
        },
      });
      this.invalidate();
    },
  });
  ui.close = ui.close.bind(ui);
  scope.onCleanup(() => {
    ui.remove();
  });
  const paint = (b: Brush) => {
    const { width: w, height: h } = ui.config;
    const t = theme(ui.props);
    const enabled = ui.interactive;
    if (!enabled || ui.content?.stale()) ui.remove();
    if (t.appearance === 'web') webField(b, ui, t);
    else
      b.circleRect([1, 1, w - 2, h - 2, 8], {
        fillStyle: enabled ? t.surface : t.soft,
        strokeStyle: enabled && (ui.hovered || ui.focused) ? t.accent : t.border,
        lineWidth: ui.PR,
      });
    const color = !enabled ? t.muted : ui.popup ? t.accent : t.text;
    brushLabel(b, ui.PR, ui.props.text, [ui.arrow ? 14 : w / 2, h / 2, w - (ui.arrow ? 47 : 22)], {
      font: t.font,
      textBaseline: 'middle',
      textAlign: ui.arrow ? 'left' : 'center',
      fillStyle: color,
      globalAlpha: enabled ? 1 : 0.6,
    });
    if (ui.arrow) {
      const sign = 1 - 2 * ui.spring('arrow', ui.popup ? 1 : 0, 38);
      b.lines(
        [
          [w - 24, h / 2 - 2 * sign, w - 19, h / 2 + 3 * sign],
          [w - 19, h / 2 + 3 * sign, w - 14, h / 2 - 2 * sign],
        ],
        { strokeStyle: color, lineCap: 'round', lineWidth: ui.PR * 1.6 }
      );
    }
    ui.popup?.paint();
  };
  return { ui, paint };
}

/** Command menu. An action can be invoked repeatedly without a selected value. */

export const DropdownLayer = /* @__PURE__ */ component<DropdownProps>(
  'layer',
  (scope) => {
    const { ui: base, paint: paintBase } = usePopupTrigger(scope);
    const ui = behavior(base, {
      arrow: true,
      get interactive() {
        return !this.props.disabled && this.props.options.some((item: Option) => !option(item).disabled);
      },
      createContent(last: boolean): Content {
        const items = this.props.options.map((o) => ({ ...option(o) }));
        const step = 36;
        const count = Math.min(7, items.length);
        const width = Math.max(this.config.width, 156);
        const height = step * count + 12;
        let index = last ? next(items, 0, -1) : next(items, -1, 1);
        let top = Math.max(0, index - count + 1);
        let snap = true;
        const row = (x: number, y: number) =>
          x >= 6 && x < width - 6 && y >= 6 && y < height - 6 ? top + Math.floor((y - 6) / step) : -1;
        const choose = (i: number) => {
          if (!items[i] || items[i].disabled) return;
          this.close();
          this.props.onSelect(items[i].value);
        };
        return {
          width,
          height,
          stale: () => {
            const options = this.props.options;
            return (
              options.length !== items.length ||
              items.some((o, i) => {
                const item = option(options[i]);
                return item.value !== o.value || item.label !== o.label || item.disabled !== o.disabled;
              })
            );
          },
          move: (x, y) => {
            const i = row(x, y);
            if (items[i] && !items[i].disabled) index = i;
          },
          pick: (x, y) => choose(row(x, y)),
          wheel: (delta) => {
            const offset = index - top;
            top = Math.max(0, Math.min(items.length - count, top + Math.sign(delta)));
            index = top + offset;
          },
          key: (key) => {
            if (submit(key)) choose(index);
            else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(key)) {
              const start = key === 'Home' ? -1 : key === 'End' ? 0 : index;
              index = next(items, start, key === 'ArrowUp' || key === 'End' ? -1 : 1);
              top = Math.max(index - count + 1, Math.min(index, top));
            } else return false;
            return true;
          },
          draw: (c, t) => {
            const highlighted = this.spring('highlight', index - top, 28, snap);
            snap = false;
            if (!items[index].disabled) {
              c.fillStyle = t.soft;
              c.beginPath();
              c.roundRect(6, 6 + highlighted * step, width - 12, step, 6);
              c.fill();
            }
            for (let i = top; i < top + count; i++) {
              c.fillStyle = items[i].disabled ? t.muted : index === i ? t.accent : t.text;
              c.globalAlpha = items[i].disabled ? 0.55 : 1;
              drawText(c, items[i].label, 15, 6 + (i - top + 0.5) * step, width - 30);
            }
            c.globalAlpha = 1;
            if (items.length > count) {
              c.fillStyle = t.border;
              const unit = (height - 12) / items.length;
              c.fillRect(width - 5, 6 + top * unit, 3, count * unit);
            }
          },
        };
      },
    });
    return paintBase;
  },
  { focusable: true, width: 160, height: 40 }
);
export type Dropdown = Interactive<DropdownProps>;
export const Dropdown = DropdownLayer.surface as LayerSurface<Dropdown>;

function paragraph(
  c: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  t: Theme,
  text: string,
  width: number
) {
  c.save();
  c.font = font(t);
  const { lines, lineHeight } = layoutText(text, {
    width: width - 32,
    lineHeight: 21,
    measure: (s) => metrics(c, s).width,
  });
  c.restore();
  const count = Math.min(lines.length, 8);
  let top = 0;
  const wheel = (delta: number) => {
    top = Math.min(lines.length - count, Math.max(0, top + Math.sign(delta)));
  };
  return {
    height: count * lineHeight,
    wheel,
    key: (key: string) => {
      if (key !== 'ArrowDown' && key !== 'ArrowUp') return false;
      wheel(key === 'ArrowUp' ? -1 : 1);
      return true;
    },
    draw: (ctx: CanvasRenderingContext2D, y: number, border: string) => {
      for (let i = 0; i < count; i++) drawText(ctx, lines[top + i].text, 16, y + i * lineHeight);
      if (count < lines.length) {
        ctx.fillStyle = border;
        const unit = (count * lineHeight) / lines.length;
        ctx.fillRect(width - 7, y - lineHeight / 2 + top * unit, 3, count * unit);
      }
    },
  };
}

export const PopconfirmLayer = /* @__PURE__ */ component<PopconfirmProps>(
  'layer',
  (scope) => {
    const { ui: base, paint: paintBase } = usePopupTrigger(scope);
    const ui = behavior(base, {
      createContent(): Content {
        const { title } = this.props;
        const width = 260;
        const copy = paragraph(this.context, theme(this.props), title, width);
        const y = 30 + copy.height;
        const height = y + 48;
        const positions = [width - 192, width - 98];
        const button = (x: number, py: number) =>
          py < y || py >= y + 34 ? -1 : positions.findIndex((left) => x >= left && x < left + 84);
        let active = 1;
        const pick = (i: number) => {
          if (i < 0) return;
          this.close();
          if (i === 1) this.props.onConfirm();
          else this.props.onCancel?.();
        };
        return {
          width,
          height,
          stale: () => this.props.title !== title,
          move: (x, py) => {
            const i = button(x, py);
            if (i >= 0) active = i;
          },
          pick: (x, py) => pick(button(x, py)),
          wheel: copy.wheel,
          key: (key) => {
            if (key === 'ArrowLeft') active = 0;
            else if (key === 'ArrowRight') active = 1;
            else if (submit(key)) pick(active);
            else return copy.key(key);
            return true;
          },
          draw: (c, t) => {
            c.fillStyle = t.text;
            copy.draw(c, 26, t.border);
            c.textAlign = 'center';
            const en = this.props.locale === 'en';
            const buttons = [
              this.props.cancelText ?? (en ? 'Cancel' : '取消'),
              this.props.confirmText ?? (en ? 'Confirm' : '确定'),
            ];
            buttons.forEach((label, i) => {
              const x = positions[i];
              c.fillStyle = i ? (active === i ? t.hover : t.accent) : active === i ? t.soft : t.surface;
              c.strokeStyle = i || active === i ? t.accent : t.border;
              c.beginPath();
              c.roundRect(x, y, 84, 34, 7);
              c.fill();
              c.stroke();
              c.fillStyle = i ? '#fff' : t.text;
              drawText(c, label, x + 42, y + 17, 72);
            });
          },
        };
      },
    });
    return paintBase;
  },
  { focusable: true, width: 140, height: 40 }
);
export type Popconfirm = Interactive<PopconfirmProps>;
export const Popconfirm = PopconfirmLayer.surface as LayerSurface<Popconfirm>;

/** Click to open. Longer descriptions scroll by touch, wheel, or arrow keys. */

export const PopoverLayer = /* @__PURE__ */ component<PopoverProps>(
  'layer',
  (scope) => {
    const { ui: base, paint: paintBase } = usePopupTrigger(scope);
    const ui = behavior(base, {
      createContent(): Content {
        const { title, content } = this.props;
        const width = 268;
        const copy = paragraph(this.context, theme(this.props), content, width);
        return {
          width,
          height: 57 + copy.height,
          stale: () => this.props.content !== content || this.props.title !== title,
          pick: () => {},
          wheel: copy.wheel,
          key: copy.key,
          draw: (c, t) => {
            c.fillStyle = t.text;
            drawText(c, title, 16, 23, width - 32);
            c.fillStyle = t.muted;
            copy.draw(c, 50, t.border);
          },
        };
      },
    });
    return paintBase;
  },
  { focusable: true, width: 140, height: 40 }
);
export type Popover = Interactive<PopoverProps>;
export const Popover = PopoverLayer.surface as LayerSurface<Popover>;
