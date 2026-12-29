import { Element, Brush, ElementConfig } from 'muser';
import { Styled, theme } from './theme';

abstract class Control<T extends Styled> extends Element<T> {
  state = { hover: false };
  constructor(config: ElementConfig = {}) {
    super({ alpha: true, ...config });
  }
  abstract activate(): void;
  created() {
    this.addEventListener('in', () => {
      if (this.props.disabled) return;
      this.changeCursor('pointer');
      void this.setState({ hover: true });
    });
    this.addEventListener('out', () => {
      this.changeCursor('default');
      void this.setState({ hover: false });
    });
    this.addEventListener('click', ({ event }) => {
      event.stopPropagation();
      if (!this.props.disabled) this.activate();
    });
  }
}

export interface ButtonProps extends Styled {
  text: string;
  action: () => void;
  variant?: 'solid' | 'outline';
}
export class Button extends Control<ButtonProps> {
  activate() {
    this.props.action?.();
  }
  render() {
    return (b: Brush) => {
      const { width: w, height: h } = this.config;
      const t = theme(this.props);
      const outline = this.props.variant === 'outline';
      const hover = this.state.hover && !this.props.disabled;
      const alpha = this.props.disabled ? 0.48 : 1;
      b.circleRect([1, 1, w - 2, h - 2, 8], {
        fillStyle: outline ? (hover ? t.soft : t.surface) : hover ? t.hover : t.accent,
        strokeStyle: outline ? t.border : undefined,
        globalAlpha: alpha,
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
      const checked = this.props.value;
      const color = this.props.disabled ? t.muted : t.accent;
      b.circleRect([1, 1, this.config.width - 2, this.config.height - 2, 4], {
        fillStyle: checked ? color : t.surface,
        strokeStyle: checked || this.state.hover ? color : t.border,
        lineWidth: 1.5 * this.PR,
      });
      if (checked)
        b.lines(
          [
            ['24%', '50%', '43%', '69%'],
            ['43%', '69%', '77%', '32%'],
          ],
          {
            strokeStyle: t.surface,
            lineWidth: 2 * this.PR,
            lineCap: 'round',
          }
        );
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
      const active = this.props.value;
      b.circleRect([0, 0, w, h, h / 2], {
        fillStyle: active ? t.accent : t.border,
        globalAlpha: this.props.disabled ? 0.5 : 1,
      });
      b.circle([active ? w - h / 2 : h / 2, h / 2, h / 2 - 3], { fillStyle: t.surface });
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
      if (this.state.hover)
        b.line([0, mid + 9, Math.min(this.config.width, b.measure(this.props.text, { font })), mid + 9], {
          strokeStyle: color,
        });
    };
  }
}
