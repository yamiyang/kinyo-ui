import { component, type LayerSurface } from 'motmot/runtime';
import type { RenderNode } from 'motmot/core';

import { brushLabel } from 'motmot-text';
import { useMotion } from './motion';
import { Brush } from 'motmot/core';
import { Styled, theme } from './theme';

export interface BadgeProps extends Styled {
  text: string;
  color?: string;
  background?: string;
}

export const BadgeLayer = /* @__PURE__ */ component<BadgeProps>(
  'layer',
  (scope) => {
    const ui = scope.node;
    return (b: Brush) => {
      const { width: w, height: h } = ui.config;
      const t = theme(ui.props);
      const ink = ui.props.color ?? t.accent;
      b.circleRect([0, 0, w, h, h / 2], { fillStyle: ui.props.background ?? t.soft });
      b.circle([11, h / 2, 3], { fillStyle: ink });
      brushLabel(b, ui.PR, ui.props.text, [19, h / 2, w - 24], {
        font: t.font,
        fillStyle: ink,
        textBaseline: 'middle',
      });
    };
  },
  { width: 40, height: 28 }
);
export type Badge = RenderNode<BadgeProps>;
export const Badge = BadgeLayer.surface as LayerSurface<Badge>;

export interface ProgressProps extends Styled {
  value: number;
  max?: number;
  color?: string;
}

export const ProgressLayer = /* @__PURE__ */ component<ProgressProps>(
  'layer',
  (scope) => {
    const ui = useMotion(scope);
    return (b: Brush) => {
      const { width: w, height: h } = ui.config;
      const t = theme(ui.props);
      const max = ui.props.max ?? 1;
      const ratio = ui.spring('progress', max > 0 ? Math.min(1, Math.max(0, ui.props.value / max)) : 0, 18);
      b.circleRect([0, 0, w, h, h / 2], { fillStyle: t.soft });
      if (ratio > 0) b.circleRect([0, 0, w * ratio, h, h / 2], { fillStyle: ui.props.color ?? t.accent });
    };
  },
  { width: 200, height: 24 }
);
export type Progress = RenderNode<ProgressProps>;
export const Progress = ProgressLayer.surface as LayerSurface<Progress>;
