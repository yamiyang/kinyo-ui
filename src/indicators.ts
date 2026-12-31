import { brushLabel } from 'motmot-text';
import { MotionElement } from './motion';
import { Element, Brush, ElementConfig } from 'motmot/core';
import { Styled, theme } from './theme';

export interface BadgeProps extends Styled {
  text: string;
  color?: string;
  background?: string;
}
export class Badge extends Element<BadgeProps> {
  constructor(config: ElementConfig = {}) {
    super({ alpha: true, ...config });
  }
  render() {
    return (b: Brush) => {
      const { width: w, height: h } = this.config;
      const t = theme(this.props);
      const ink = this.props.color ?? t.accent;
      b.circleRect([0, 0, w, h, h / 2], { fillStyle: this.props.background ?? t.soft });
      b.circle([11, h / 2, 3], { fillStyle: ink });
      brushLabel(b, this.PR, this.props.text, [19, h / 2, w - 24], {
        font: t.font,
        fillStyle: ink,
        textBaseline: 'middle',
      });
    };
  }
}
export interface ProgressProps extends Styled {
  value: number;
  max?: number;
  color?: string;
}
export class Progress extends MotionElement<ProgressProps> {
  constructor(config: ElementConfig = {}) {
    super({ alpha: true, ...config });
  }
  render() {
    return (b: Brush) => {
      const { width: w, height: h } = this.config;
      const t = theme(this.props);
      const max = this.props.max ?? 1;
      const ratio = this.spring(
        'progress',
        max > 0 ? Math.min(1, Math.max(0, this.props.value / max)) : 0,
        18
      );
      b.circleRect([0, 0, w, h, h / 2], { fillStyle: t.soft });
      if (ratio > 0) b.circleRect([0, 0, w * ratio, h, h / 2], { fillStyle: this.props.color ?? t.accent });
    };
  }
}
