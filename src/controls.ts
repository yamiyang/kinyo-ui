import { component, type LayerScope, type LayerSurface } from 'motmot/runtime';

import { behavior } from './behavior';
import { useInteractive, type Interactive } from './focus';
import { measureButton, buttonStyle } from './native/style';
import { brushLabel } from 'motmot-text';
import { Brush } from 'motmot/core';
import { Styled, theme } from './theme';

// The button face stays a solid colour. Only the inner rim catches light.
function rim(b: Brush, pr: number, w: number, h: number, r: number, inset: number, recessed: boolean) {
  const light = b.ctx.createLinearGradient(0, 0, 0, h * pr);
  light.addColorStop(0, recessed ? 'rgba(10,17,32,.18)' : 'rgba(255,255,255,.28)');
  light.addColorStop(1, recessed ? 'rgba(255,255,255,.10)' : 'rgba(10,17,32,.12)');
  b.circleRect([inset, inset, w - 2 * inset, h - 2 * inset, r], { strokeStyle: light, lineWidth: pr });
}

type PressSource = 'mouse' | 'touch' | 'key';

export function usePressable<P extends Styled>(scope: LayerScope<P>) {
  const base = useInteractive(scope);
  const previousKey = base.key.bind(base);
  const previousFocusChanged = base.focusChanged.bind(base);
  const ui = behavior(base, {
    gesture: undefined as AbortController | undefined,
    source: undefined as PressSource | undefined,
    keyboard: false,
    get held() {
      if (!this.gesture || this.props.disabled) return false;
      return this.source === 'mouse' ? this.hovered : this.props.theme?.appearance === 'web';
    },
    get showFocus() {
      return this.focused && this.keyboard && !this.props.disabled;
    },
    release() {
      this.gesture?.abort();
      this.gesture = undefined;
      this.source = undefined;
      if (!this.disposed) this.invalidate();
    },
    hold(source: PressSource, id?: number | string) {
      if (this.disposed || this.props.disabled || typeof window === 'undefined') return;
      this.gesture?.abort();
      this.gesture = new AbortController();
      this.source = source;
      this.keyboard = source === 'key';
      const options = { signal: this.gesture.signal, capture: true };
      window.addEventListener('blur', this.release, { signal: options.signal });
      if (source === 'mouse') window.addEventListener('mouseup', this.release, options);
      else if (source === 'key') {
        window.addEventListener(
          'keyup',
          (e) => {
            if (e.key !== id) return;
            this.release();
            // Space commits on release. Moving focus or losing the window cancels it.
            if (id === ' ' && !this.disposed && this.host?.isCurrent(this))
              this.activate(this.config.width / 2, this.config.height / 2);
          },
          options
        );
      } else {
        const end = (e: TouchEvent) => {
          if (Array.from(e.changedTouches).some((finger) => finger.identifier === id)) this.release();
        };
        window.addEventListener('touchend', end, options);
        window.addEventListener('touchcancel', end, options);
      }
      this.invalidate();
    },
    press(_x: number, _y: number, _event: MouseEvent) {
      if (this.props.theme?.appearance === 'web') this.hold('mouse');
    },
    touchPress(id: number) {
      if (this.props.theme?.appearance === 'web') this.hold('touch', id);
    },
    focusChanged(focused: boolean) {
      this.keyboard = focused;
      if (!focused && this.source === 'key') this.release();
      previousFocusChanged(focused);
    },
    key(e: KeyboardEvent) {
      if (this.props.theme?.appearance === 'web' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        if (e.repeat) return;
        this.hold('key', e.key);
        if (e.key === ' ') return;
      }
      previousKey(e);
    },
  });
  ui.release = ui.release.bind(ui);
  scope.onCleanup(() => {
    if (ui.gesture) ui.release();
  });
  return ui;
}

export interface ButtonProps extends Styled {
  text: string;
  action: () => void;
  variant?: 'solid' | 'outline';
  /** Resolved appearance for the declarative adapter, in logical pixels. */
  face?: {
    left: number;
    right: number;
    top: number;
    bottom: number;
    customX: boolean;
    align?: 'left' | 'center' | 'right';
    fill?: string;
    color?: string;
    border?: string;
    radius?: number;
  };
}

export const ButtonLayer = /* @__PURE__ */ component<ButtonProps>(
  'layer',
  (scope) => {
    const ui = behavior(usePressable(scope), {
      press() {
        this.hold('mouse');
      },
      activate(_x?: number, _y?: number) {
        this.props.action?.();
      },
    });
    return (b: Brush) => {
      const { width: w, height: h } = ui.config;
      const t = theme(ui.props);
      const outline = ui.props.variant === 'outline';
      const hover = (ui.hovered || ui.focused) && !ui.props.disabled;
      const alpha = ui.props.disabled ? 0.48 : 1;
      const heat = ui.spring('hover', hover ? 1 : 0, 40);
      const web = t.appearance === 'web';
      const pressed = ui.held;
      const face = ui.props.face;
      const radius = Math.min(face?.radius ?? 8, Math.max(0, (Math.min(w, h) - 2) / 2));
      const rect = [1, 1, w - 2, h - 2, radius] as const;
      b.circleRect(rect, {
        fillStyle: face?.fill ?? (outline ? t.surface : t.accent),
        strokeStyle: face?.border ?? (outline ? t.border : web ? 'rgba(10,17,32,.12)' : undefined),
        lineWidth: web ? ui.PR : undefined,
        ...(web && !ui.props.disabled && !pressed
          ? { shadowColor: 'rgba(10,17,32,.16)', shadowOffsetY: ui.PR, shadowBlur: ui.PR }
          : {}),
        globalAlpha: alpha,
      });
      if (heat && face?.fill === undefined)
        b.circleRect(rect, { fillStyle: outline ? t.soft : t.hover, globalAlpha: alpha * heat });
      if (pressed && face?.fill === undefined)
        b.circleRect(rect, { fillStyle: web ? '#000' : t.text, globalAlpha: 0.13 });
      if (web && !ui.props.disabled) {
        rim(b, ui.PR, w, h, Math.max(0, radius - 1), 1.5, pressed);
        if (ui.showFocus)
          b.circleRect([3.5, 3.5, w - 7, h - 7, Math.max(0, radius - 2)], {
            strokeStyle: outline ? t.accent : t.surface,
            lineWidth: 1.5 * ui.PR,
          });
      }
      const left = face?.left ?? 16,
        right = face?.right ?? 16;
      const align = face?.align ?? 'center';
      const x = align === 'left' ? left : align === 'right' ? w - right : (w + left - right) / 2;
      const y = (h + (face?.top ?? 12) - (face?.bottom ?? 12)) / 2;
      const available = face?.customX ? w - left - right : w - 16;
      if (available <= 0) return;
      brushLabel(b, ui.PR, ui.props.text, [x, y + (web && pressed ? 1 : 0), available], {
        font: t.font,
        fillStyle: face?.color ?? (outline ? t.text : t.surface),
        textAlign: align,
        textBaseline: 'middle',
        globalAlpha: alpha,
      });
    };
  },
  { focusable: true, measureContent: measureButton, resolveStyle: buttonStyle }
);
export type Button = Interactive<ButtonProps>;
export const Button = ButtonLayer.surface as LayerSurface<Button>;

export interface ToggleProps extends Styled {
  value: boolean;
  onChange: (next: boolean) => void;
}

export const CheckboxLayer = /* @__PURE__ */ component<ToggleProps>(
  'layer',
  (scope) => {
    const ui = behavior(usePressable(scope), {
      activate() {
        this.props.onChange?.(!this.props.value);
      },
    });
    return (b: Brush) => {
      const t = theme(ui.props);
      const checked = ui.spring('check', ui.props.value ? 1 : 0, 30);
      const color = ui.props.disabled ? t.muted : t.accent;
      const { width: w, height: h } = ui.config;
      const web = t.appearance === 'web';
      const hover = (!web || !ui.props.disabled) && (ui.hovered || ui.focused);
      b.circleRect([1, 1, w - 2, h - 2, 4], {
        fillStyle: web && (hover || ui.props.disabled) ? t.soft : t.surface,
        strokeStyle: checked || hover ? color : t.border,
        lineWidth: 1.5 * ui.PR,
      });
      if (checked) {
        b.circleRect([1, 1, w - 2, h - 2, 4], {
          fillStyle: color,
          globalAlpha: checked * (web && ui.props.disabled ? 0.55 : 1),
        });
        const a = Math.min(1, checked * 3),
          z = Math.max(0, (checked * 3 - 1) / 2);
        const pen = { strokeStyle: t.surface, lineWidth: 2 * ui.PR, lineCap: 'round' as const };
        b.line([0.24 * w, 0.5 * h, (0.24 + 0.19 * a) * w, (0.5 + 0.19 * a) * h], pen);
        if (z) b.line([0.43 * w, 0.69 * h, (0.43 + 0.34 * z) * w, (0.69 - 0.37 * z) * h], pen);
      }
      if (web && !ui.props.disabled) {
        if (ui.held) b.circleRect([1, 1, w - 2, h - 2, 4], { fillStyle: 'rgba(0,0,0,.12)' });
        rim(b, ui.PR, w, h, 3, 1.5, ui.held || !checked);
        if (ui.showFocus)
          b.circleRect([3, 3, w - 6, h - 6, 2], {
            strokeStyle: checked ? t.surface : t.accent,
            lineWidth: ui.PR,
          });
      }
    };
  },
  { focusable: true, width: 24, height: 24 }
);
export type Checkbox = Interactive<ToggleProps>;
export const Checkbox = CheckboxLayer.surface as LayerSurface<Checkbox>;

export const SwitchLayer = /* @__PURE__ */ component<ToggleProps>(
  'layer',
  (scope) => {
    const ui = behavior(usePressable(scope), {
      activate() {
        this.props.onChange?.(!this.props.value);
      },
    });
    return (b: Brush) => {
      const { width: w, height: h } = ui.config;
      const t = theme(ui.props);
      const progress = ui.spring('slide', ui.props.value ? 1 : 0, 27);
      const alpha = ui.props.disabled ? 0.5 : 1;
      if (progress < 1) b.circleRect([0, 0, w, h, h / 2], { fillStyle: t.border, globalAlpha: alpha });
      if (progress)
        b.circleRect([0, 0, w, h, h / 2], { fillStyle: t.accent, globalAlpha: alpha * progress });
      const x = h / 2 + progress * (w - h);
      const r = Math.max(1, h / 2 - 3);
      if (t.appearance !== 'web') {
        b.circle([x, h / 2, r], { fillStyle: t.surface });
        return;
      }
      const held = ui.held;
      if (!ui.props.disabled) {
        if (ui.hovered || held)
          b.circleRect([0, 0, w, h, h / 2], { fillStyle: '#000', globalAlpha: held ? 0.13 : 0.05 });
        rim(b, ui.PR, w, h, h / 2, 0.5, true);
        if (ui.showFocus)
          b.circleRect([1.25, 1.25, w - 2.5, h - 2.5, h / 2], {
            strokeStyle: progress > 0.5 ? t.surface : t.accent,
            lineWidth: 1.5 * ui.PR,
          });
      }
      const thumb = b.ctx.createLinearGradient(0, (h / 2 - r) * ui.PR, 0, (h / 2 + r) * ui.PR);
      thumb.addColorStop(0.35, '#fff');
      thumb.addColorStop(1, '#f1f3f7');
      b.circle([x, h / 2 + (held ? 0.5 : 0), r], {
        fillStyle: thumb,
        globalAlpha: ui.props.disabled ? 0.7 : 1,
        shadowColor: ui.props.disabled ? 'transparent' : 'rgba(10,17,32,.32)',
        shadowOffsetY: (held ? 0.25 : 1) * ui.PR,
        shadowBlur: (held ? 1 : 2) * ui.PR,
      });
    };
  },
  { focusable: true, width: 46, height: 28 }
);
export type Switch = Interactive<ToggleProps>;
export const Switch = SwitchLayer.surface as LayerSurface<Switch>;

export interface LinkProps extends Styled {
  href: string;
  text: string;
}

export const LinkLayer = /* @__PURE__ */ component<LinkProps>(
  'layer',
  (scope) => {
    const ui = behavior(useInteractive(scope), {
      activate() {
        if (typeof window === 'undefined') return;
        const url = new URL(this.props.href, window.location.href);
        if (['http:', 'https:', 'mailto:'].includes(url.protocol))
          window.open(url.href, '_blank', 'noopener,noreferrer');
      },
    });
    return (b: Brush) => {
      const t = theme(ui.props);
      const color = ui.props.disabled ? t.muted : t.accent;
      const mid = ui.config.height / 2;
      const font = t.font;
      const labelWidth = brushLabel(b, ui.PR, ui.props.text, [0, mid, ui.config.width], {
        font,
        textBaseline: 'middle',
        fillStyle: color,
      });
      if (ui.hovered || ui.focused)
        b.line([0, mid + 9, labelWidth, mid + 9], {
          strokeStyle: color,
        });
    };
  },
  { focusable: true, width: 120, height: 32 }
);
export type Link = Interactive<LinkProps>;
export const Link = LinkLayer.surface as LayerSurface<Link>;
