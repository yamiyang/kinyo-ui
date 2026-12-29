import { ink, dotField } from './ink';
import { Brush } from 'muser';
import { Styled, theme } from './theme';
import { Interactive as Control } from './focus';

export interface ButtonProps extends Styled {
  text: string;
  action: () => void;
  variant?: 'solid' | 'outline';
}
export class Button extends Control<ButtonProps> {
  created() {
    super.created();
    this.followPointer();
  }
  private origin = { x: 0, y: 0 };
  activate(x = this.config.width / 2, y = this.config.height / 2) {
    this.origin = { x, y };
    this.impulse('ripple');
    this.props.action?.();
  }
  render() {
    return (b: Brush) => {
      const { width: w, height: h } = this.config;
      const t = theme(this.props);
      const outline = this.props.variant === 'outline';
      const hover = (this.state.hover || this.state.focused) && !this.props.disabled;
      const alpha = this.props.disabled ? 0.48 : 1;
      const heat = this.spring('hover', hover ? 1 : 0);
      const ripple = this.spring('ripple', 1, 16);
      const pad = ripple === 1 ? 0 : Math.sin(Math.PI * ripple) * 1.4;
      const rect = [1 + pad, 1 + pad, w - 2 - pad * 2, h - 2 - pad * 2, 8] as const;
      b.circleRect(rect, {
        fillStyle: outline ? t.surface : t.accent,
        strokeStyle: outline ? t.border : undefined,
        globalAlpha: alpha,
      });
      if (heat) b.circleRect(rect, { fillStyle: outline ? t.soft : t.hover, globalAlpha: alpha * heat });
      const at = this.pointer ?? { x: w / 2, y: h / 2 };
      const aim = { x: this.spring('aimX', at.x, 36), y: this.spring('aimY', at.y, 36) };
      const field = this.spring('dots', this.state.hover ? 1 : 0, 19);
      if (this.animated && (ripple < 1 || field))
        ink(b.ctx, this.PR, (c) => {
          c.beginPath();
          c.roundRect(...rect);
          c.clip();
          const color = outline ? t.accent : t.surface;
          if (ripple < 1) {
            c.globalAlpha = (1 - ripple) * 0.33;
            c.fillStyle = color;
            c.beginPath();
            c.arc(this.origin.x, this.origin.y, Math.hypot(w, h) * ripple, 0, Math.PI * 2);
            c.fill();
          }
          dotField(c, w, h, aim, field, this.origin, ripple, color);
        });
      b.text(this.props.text, [w / 2, h / 2, w - 16], {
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
      const checked = this.spring('check', this.props.value ? 1 : 0, 19);
      const color = this.props.disabled ? t.muted : t.accent;
      const { width: w, height: h } = this.config;
      b.circleRect([1, 1, w - 2, h - 2, 4], {
        fillStyle: t.surface,
        strokeStyle: checked || this.state.hover || this.state.focused ? color : t.border,
        lineWidth: 1.5 * this.PR,
      });
      if (checked) {
        if (checked === 1) b.circleRect([1, 1, w - 2, h - 2, 4], { fillStyle: color });
        else
          ink(b.ctx, this.PR, (c) => {
            c.beginPath();
            c.roundRect(1, 1, w - 2, h - 2, 4);
            c.clip();
            c.fillStyle = color;
            c.beginPath();
            c.arc(w * 0.27, h * 0.51, Math.hypot(w * 0.76, h * 0.55) * checked, 0, Math.PI * 2);
            c.fill();
          });
        const a = Math.min(1, checked * 3),
          z = Math.max(0, (checked * 3 - 1) / 2);
        const pen = { strokeStyle: t.surface, lineWidth: 2 * this.PR, lineCap: 'round' as const };
        b.line([0.24 * w, 0.5 * h, (0.24 + 0.19 * a) * w, (0.5 + 0.19 * a) * h], pen);
        if (z) b.line([0.43 * w, 0.69 * h, (0.43 + 0.34 * z) * w, (0.69 - 0.37 * z) * h], pen);
        if (checked < 1)
          b.circle(
            [
              (0.24 + 0.19 * a + 0.34 * z) * w,
              (0.5 + 0.19 * a - 0.37 * z) * h,
              1 + 2 * Math.sin(checked * Math.PI),
            ],
            { fillStyle: t.surface }
          );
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
      const tail = this.spring('tail', this.props.value ? 1 : 0, 15);
      const x = h / 2 + progress * (w - h),
        lag = (tail - progress) * (w - h);
      const radius = Math.max(1, h / 2 - 3);
      if (Math.abs(lag) < 0.15) b.circle([x, h / 2, radius], { fillStyle: t.surface });
      else
        ink(b.ctx, this.PR, (c) => {
          // Pull a narrowing neck behind the thumb and merge it back at rest.
          c.translate(x, h / 2);
          c.scale(Math.sign(lag), 1);
          const length = Math.abs(lag),
            r = radius,
            tip = length,
            neck = r * (1 - 0.58 * Math.min(1, length / r));
          c.fillStyle = t.surface;
          c.beginPath();
          c.arc(0, 0, r, Math.PI / 2, Math.PI * 1.5);
          c.bezierCurveTo(tip * 0.56, -r, tip * 0.52, -neck, tip, -neck);
          c.arc(tip, 0, neck, -Math.PI / 2, Math.PI / 2);
          c.bezierCurveTo(tip * 0.52, neck, tip * 0.56, r, 0, r);
          c.fill();
        });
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
      b.text(this.props.text, [0, mid, this.config.width], { font, textBaseline: 'middle', fillStyle: color });
      if (this.state.hover || this.state.focused)
        b.line([0, mid + 9, Math.min(this.config.width, b.measure(this.props.text, { font })), mid + 9], {
          strokeStyle: color,
        });
    };
  }
}
