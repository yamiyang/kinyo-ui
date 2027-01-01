import { Brush, Element, ElementConfig, useElement } from 'motmot/core';
import { brushLabel, brushMeasure, ellipsize, layoutText } from 'motmot-text';
import { Styled, theme } from './theme';
import { option, Option } from './choice';
import { Button, ButtonProps } from './controls';

abstract class Basic<P extends Styled> extends Element<P> {
  constructor(config: ElementConfig = {}) {
    super({ alpha: true, ...config });
  }
}

export interface TypographyProps extends Styled {
  text: string;
  font?: string;
  color?: string;
  align?: 'left' | 'center' | 'right';
  lineHeight?: number;
  maxLines?: number;
}

export class Typography extends Basic<TypographyProps> {
  render() {
    return (b: Brush) => {
      const { width, height } = this.config;
      const t = theme(this.props);
      const {
        text,
        font = t.font,
        color = t.text,
        align = 'left',
        lineHeight = 22,
        maxLines = Infinity,
      } = this.props;
      // A flex box may have fractional logical edges. Compare the device
      // extents actually allocated, including the last partially rounded row.
      const limit = Math.floor(
        Math.min(maxLines, (Math.round(height * this.PR) + 1 - 1e-8) / (lineHeight * this.PR))
      );
      if (!(limit >= 1 && width > 0 && lineHeight > 0)) return;
      const measure = brushMeasure(b, this.PR, font);
      if (
        maxLines === 1 &&
        !/[\r\n]/.test(text) &&
        measure(text) * this.PR <= Math.round(width * this.PR) + 1e-8
      ) {
        brushLabel(
          b,
          this.PR,
          text,
          [align === 'left' ? 0 : align === 'right' ? width : width / 2, lineHeight / 2],
          {
            font,
            fillStyle: color,
            textAlign: align,
            textBaseline: 'middle',
          }
        );
        return;
      }
      const { lines } = layoutText(text, { measure, width, lineHeight });
      const x = align === 'left' ? 0 : align === 'right' ? width : width / 2;
      for (let i = 0; i < Math.min(limit, lines.length); i++) {
        const line = lines[i];
        const more = i === limit - 1 && lines.length > limit;
        const value = ellipsize(more ? line.text.trimEnd() + '…' : line.text, width, measure);
        brushLabel(b, this.PR, value, [x, line.y + lineHeight / 2], {
          font,
          fillStyle: color,
          textAlign: align,
          textBaseline: 'middle',
        });
      }
    };
  }
}

const paths = {
  compass: 'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12 M17 7L14 14L7 17L10 10Z',
  check: 'M3 12L9 18L21 6',
  search: 'M17 10A7 7 0 1 1 3 10A7 7 0 1 1 17 10 M15 15L21 21',
  plus: 'M12 3V21 M3 12H21',
  close: 'M5 5L19 19 M5 19L19 5',
  download: 'M12 3V16 M6 10L12 16L18 10 M3 16V21H21V16',
};
export type IconProps = Styled & { color?: string; strokeWidth?: number } & (
    | { name: keyof typeof paths; path?: never }
    | { name?: never; /** SVG path in a 24 × 24 view box. */ path: string }
  );
export class Icon extends Basic<IconProps> {
  render() {
    return ({ ctx: c }: Brush) => {
      const { width, height } = this.config,
        size = Math.min(width, height);
      const d = this.props.path ?? paths[this.props.name!];
      if (!d || !size) return;
      const shape = new Path2D(d);
      c.save();
      c.translate(((width - size) * this.PR) / 2, ((height - size) * this.PR) / 2);
      c.scale((size * this.PR) / 24, (size * this.PR) / 24);
      c.strokeStyle = this.props.color ?? theme(this.props).accent;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.lineWidth = this.props.strokeWidth ?? 1.7;
      c.stroke(shape);
      c.restore();
    };
  }
}
export interface ButtonGroupProps extends Styled {
  /** Values identify the buttons and must be unique. */
  options: readonly Option[];
  onAction: (value: string) => void;
  variant?: ButtonProps['variant'];
}
export class ButtonGroup extends Basic<ButtonGroupProps> {
  render() {
    return () => {
      const { options, variant, disabled, motion, theme, locale, onFocusVisible } = this.props;
      const { width: w, height } = this.config;
      const active = new Set(options.map((entry) => 'button-' + option(entry).value));
      for (const key of Object.keys(this.childMap)) {
        if (!active.has(key)) {
          this.childMap[key].destroy();
          delete this.childMap[key];
        }
      }
      if (!options.length) return;
      const gap = Math.min(4, w / options.length / 4);
      const width = (w - gap * (options.length - 1)) / options.length;
      options.forEach((entry, i) => {
        const { label, value, disabled: off } = option(entry);
        useElement(Button, { key: 'button-' + value, width, height })({
          text: label,
          disabled: disabled || off,
          variant: variant ?? 'outline',
          motion,
          theme,
          locale,
          onFocusVisible,
          action: () => this.props.onAction(value),
        }).paste({ x: (width + gap) * i });
      });
    };
  }
}
