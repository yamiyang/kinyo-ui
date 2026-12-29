import { brushLabel } from 'muser-text';
import { Brush } from 'muser';
import { Styled, theme } from './theme';
import { Interactive as Control } from './focus';

export interface ButtonProps extends Styled {
  text: string;
  action: () => void;
  variant?: 'solid' | 'outline';
}
export class Button extends Control<ButtonProps> {
  private pressed = false;
  private release = () => {
    window.removeEventListener('mouseup', this.release);
    window.removeEventListener('blur', this.release);
    this.pressed = false;
    if (!this.disposed) this.invalidate();
  };
  press() {
    this.pressed = true;
    window.addEventListener('mouseup', this.release);
    window.addEventListener('blur', this.release);
    this.invalidate();
  }
  destroyed() {
    if (this.pressed) this.release();
    super.destroyed();
  }
  activate(_x?: number, _y?: number) {
    this.props.action?.();
  }
  render() {
    return (b: Brush) => {
      const { width: w, height: h } = this.config;
      const t = theme(this.props);
      const outline = this.props.variant === 'outline';
      const hover = (this.state.hover || this.state.focused) && !this.props.disabled;
      const alpha = this.props.disabled ? 0.48 : 1;
      const heat = this.spring('hover', hover ? 1 : 0, 40);
      const pressed = this.pressed && this.state.hover && !this.props.disabled;
      const rect = [1, 1, w - 2, h - 2, 8] as const;
      b.circleRect(rect, {
        fillStyle: outline ? t.surface : t.accent,
        strokeStyle: outline ? t.border : undefined,
        globalAlpha: alpha,
      });
      if (heat) b.circleRect(rect, { fillStyle: outline ? t.soft : t.hover, globalAlpha: alpha * heat });
      if (pressed) b.circleRect(rect, { fillStyle: t.text, globalAlpha: 0.13 });
      brushLabel(b, this.PR, this.props.text, [w / 2, h / 2, w - 16], {
        font: t.font,
        fillStyle: outline ? t.text : t.surface,
        textAlign: 'center',
        textBaseline: 'middle',
        globalAlpha: alpha,
      });
    };
  }
}

export interface ToggleProps extends Styled {
  value: boolean;
  onChange: (next: boolean) => void;
}
export class Checkbox extends Control<ToggleProps> {
  activate() {
    this.props.onChange?.(!this.props.value);
  }
  render() {
    return (b: Brush) => {
      const t = theme(this.props);
      const checked = this.spring('check', this.props.value ? 1 : 0, 30);
      const color = this.props.disabled ? t.muted : t.accent;
      const { width: w, height: h } = this.config;
      b.circleRect([1, 1, w - 2, h - 2, 4], {
        fillStyle: t.surface,
        strokeStyle: checked || this.state.hover || this.state.focused ? color : t.border,
        lineWidth: 1.5 * this.PR,
      });
      if (checked) {
        b.circleRect([1, 1, w - 2, h - 2, 4], { fillStyle: color, globalAlpha: checked });
        const a = Math.min(1, checked * 3),
          z = Math.max(0, (checked * 3 - 1) / 2);
        const pen = { strokeStyle: t.surface, lineWidth: 2 * this.PR, lineCap: 'round' as const };
        b.line([0.24 * w, 0.5 * h, (0.24 + 0.19 * a) * w, (0.5 + 0.19 * a) * h], pen);
        if (z) b.line([0.43 * w, 0.69 * h, (0.43 + 0.34 * z) * w, (0.69 - 0.37 * z) * h], pen);
      }
    };
  }
}

export class Switch extends Control<ToggleProps> {
  activate() {
    this.props.onChange?.(!this.props.value);
  }
  render() {
    return (b: Brush) => {
      const { width: w, height: h } = this.config;
      const t = theme(this.props);
      const progress = this.spring('slide', this.props.value ? 1 : 0, 27);
      const alpha = this.props.disabled ? 0.5 : 1;
      if (progress < 1) b.circleRect([0, 0, w, h, h / 2], { fillStyle: t.border, globalAlpha: alpha });
      if (progress) b.circleRect([0, 0, w, h, h / 2], { fillStyle: t.accent, globalAlpha: alpha * progress });
      const x = h / 2 + progress * (w - h);
      b.circle([x, h / 2, Math.max(1, h / 2 - 3)], { fillStyle: t.surface });
    };
  }
}

export interface LinkProps extends Styled {
  href: string;
  text: string;
}
export class Link extends Control<LinkProps> {
  activate() {
    if (typeof window === 'undefined') return;
    const url = new URL(this.props.href, window.location.href);
    if (['http:', 'https:', 'mailto:'].includes(url.protocol))
      window.open(url.href, '_blank', 'noopener,noreferrer');
  }
  render() {
    return (b: Brush) => {
      const t = theme(this.props);
      const color = this.props.disabled ? t.muted : t.accent;
      const mid = this.config.height / 2;
      const font = t.font;
      const labelWidth = brushLabel(b, this.PR, this.props.text, [0, mid, this.config.width], {
        font,
        textBaseline: 'middle',
        fillStyle: color,
      });
      if (this.state.hover || this.state.focused)
        b.line([0, mid + 9, labelWidth, mid + 9], {
          strokeStyle: color,
        });
    };
  }
}
