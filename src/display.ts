import { component, type LayerScope, type LayerSurface } from 'motmot/runtime';
import type { RenderNode } from 'motmot/core';
import { behavior } from './behavior';
import { useInteractive, type Interactive } from './focus';
import { brushMeasure, brushLabel, graphemes, drawText } from 'motmot-text';
import { Brush } from 'motmot/core';

import { theme, Styled } from './theme';
import { panel, showPopup } from './popup';

export interface LabelProps extends Styled {
  text: string;
}

export const AvatarLayer = /* @__PURE__ */ component<LabelProps>(
  'layer',
  (scope) => {
    const ui = scope.node;
    return (b: Brush) => {
      const { width: w, height: h } = ui.config,
        t = theme(ui.props);
      b.circle([w / 2, h / 2, Math.min(w, h) / 2], { fillStyle: t.soft });
      brushLabel(b, ui.PR, graphemes(ui.props.text).slice(0, 2).join(''), [w / 2, h / 2, w * 0.8], {
        font: '600 ' + Math.round(h * 0.37) + 'pr system-ui',
        fillStyle: t.accent,
        textAlign: 'center',
        textBaseline: 'middle',
      });
    };
  },
  { width: 40, height: 40 }
);
export type Avatar = RenderNode<LabelProps>;
export const Avatar = AvatarLayer.surface as LayerSurface<Avatar>;

export const DividerLayer = /* @__PURE__ */ component<LabelProps>(
  'layer',
  (scope) => {
    const ui = scope.node;
    return (b: Brush) => {
      const { width: w, height: h } = ui.config,
        t = theme(ui.props),
        l = Math.max(0, (w - brushMeasure(b, ui.PR, t.font)(ui.props.text)) / 2 - 14);
      b.lines(
        [
          [0, h / 2, l, h / 2],
          [w - l, h / 2, w, h / 2],
        ],
        { strokeStyle: t.border, lineWidth: ui.PR }
      );
      brushLabel(b, ui.PR, ui.props.text, [w / 2, h / 2, w - 12], {
        font: t.font,
        fillStyle: t.muted,
        textAlign: 'center',
        textBaseline: 'middle',
      });
    };
  },
  { width: 200, height: 24 }
);
export type Divider = RenderNode<LabelProps>;
export const Divider = DividerLayer.surface as LayerSurface<Divider>;

export const SkeletonLayer = /* @__PURE__ */ component<Styled & { rows?: number }>(
  'layer',
  (scope) => {
    const ui = scope.node;
    return (b: Brush) => {
      const t = theme(ui.props),
        n = Math.max(1, ui.props.rows ?? 3),
        h = ui.config.height / n;
      for (let i = 0; i < n; i++)
        b.circleRect(
          [
            0,
            i * h + 4,
            ui.config.width * (i === n - 1 ? 0.57 : i === 0 ? 0.76 : 1),
            Math.max(2, h - 8),
            5,
          ],
          { fillStyle: t.border, globalAlpha: 0.56 }
        );
    };
  },
  { width: 280, height: 92 }
);
export type Skeleton = RenderNode<Styled & { rows?: number }>;
export const Skeleton = SkeletonLayer.surface as LayerSurface<Skeleton>;

export const AlertLayer = /* @__PURE__ */ component<
  LabelProps & { type?: 'info' | 'success' | 'warning' | 'error' }
>(
  'layer',
  (scope) => {
    const ui = scope.node;
    return (b: Brush) => {
      const { width: w, height: h } = ui.config,
        t = theme(ui.props);
      const kind = ui.props.type ?? 'info',
        color = { info: t.accent, success: '#15865f', warning: '#b76b09', error: '#c14036' }[kind];
      b.circleRect([0, 0, w, h, 9], { fillStyle: color, globalAlpha: 0.1 });
      b.circle([22, h / 2, 9], { fillStyle: color });
      brushLabel(b, ui.PR, kind === 'info' ? 'i' : kind === 'success' ? '✓' : '!', [22, h / 2], {
        font: 'bold 13pr system-ui',
        textBaseline: 'middle',
        textAlign: 'center',
        fillStyle: '#fff',
      });
      brushLabel(b, ui.PR, ui.props.text, [40, h / 2, w - 50], {
        fillStyle: t.text,
        font: t.font,
        textBaseline: 'middle',
      });
    };
  },
  { width: 320, height: 64 }
);
export type Alert = RenderNode<LabelProps & { type?: 'info' | 'success' | 'warning' | 'error' }>;
export const Alert = AlertLayer.surface as LayerSurface<Alert>;

export interface NavProps extends Styled {
  items: readonly string[];
  value: number;
  onChange: (index: number) => void;
}
function useBreadcrumb(scope: LayerScope<NavProps>) {
  const base = useInteractive(scope);
  const previousKey = base.key.bind(base);
  const ui = behavior(base, {
    activate(x: number) {
      const n = this.props.items.length;
      const i = Math.floor((x / this.config.width) * n);
      if (i < n) this.props.onChange(i);
    },
    key(e: KeyboardEvent) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        this.props.onChange(
          Math.min(
            this.props.items.length - 1,
            Math.max(0, this.props.value + (e.key === 'ArrowRight' ? 1 : -1))
          )
        );
      } else previousKey(e);
    },
  });
  const paint = (b: Brush) => {
    const t = theme(ui.props),
      w = ui.config.width / ui.props.items.length,
      y = ui.config.height / 2;
    ui.props.items.forEach((item, i) => {
      brushLabel(b, ui.PR, item, [w * (i + 0.5), y, w - 16], {
        textAlign: 'center',
        textBaseline: 'middle',
        font: t.font,
        fillStyle: i === ui.props.value ? t.accent : t.muted,
      });
      if (i)
        brushLabel(b, ui.PR, '/', [w * i, y], {
          textAlign: 'center',
          textBaseline: 'middle',
          fillStyle: t.border,
          font: t.font,
        });
    });
  };
  return { ui, paint };
}

export const BreadcrumbLayer = /* @__PURE__ */ component<NavProps>(
  'layer',
  (scope) => {
    return useBreadcrumb(scope).paint;
  },
  { focusable: true, width: 320, height: 36 }
);
export type Breadcrumb = Interactive<NavProps>;
export const Breadcrumb = BreadcrumbLayer.surface as LayerSurface<Breadcrumb>;

export const StepsLayer = /* @__PURE__ */ component<NavProps>(
  'layer',
  (scope) => {
    const { ui: base, paint: paintBase } = useBreadcrumb(scope);
    const ui = base;
    return (b: Brush) => {
      const t = theme(ui.props),
        w = ui.config.width / ui.props.items.length;
      ui.props.items.forEach((item, i) => {
        const x = (i + 0.5) * w,
          done = i <= ui.props.value;
        if (i) b.rect([x - w + 16, 13, w - 32, 2], { fillStyle: done ? t.accent : t.border });
        b.circle([x, 14, 12], { fillStyle: done ? t.accent : t.soft });
        brushLabel(b, ui.PR, String(i + 1), [x, 14], {
          font: t.font,
          fillStyle: done ? t.surface : t.muted,
          textBaseline: 'middle',
          textAlign: 'center',
        });
        brushLabel(b, ui.PR, item, [x, 42, w - 4], {
          font: t.font,
          textBaseline: 'middle',
          textAlign: 'center',
          fillStyle: done ? t.text : t.muted,
        });
      });
    };
  },
  { focusable: true, width: 320, height: 52 }
);
export type Steps = Interactive<NavProps>;
export const Steps = StepsLayer.surface as LayerSurface<Steps>;

export interface CollapseProps extends Styled {
  title: string;
  text: string;
  open: boolean;
  onChange: (open: boolean) => void;
}

export const CollapseLayer = /* @__PURE__ */ component<CollapseProps>(
  'layer',
  (scope) => {
    const ui = behavior(useInteractive(scope), {
      activate() {
        this.props.onChange(!this.props.open);
      },
    });
    return (b: Brush) => {
      const t = theme(ui.props),
        w = ui.config.width;
      brushLabel(b, ui.PR, ui.props.title, [6, 18, w - 36], {
        font: t.font,
        fillStyle: t.text,
        textBaseline: 'middle',
      });
      brushLabel(b, ui.PR, ui.props.open ? '−' : '+', [w - 23, 18], {
        font: '18pr system-ui',
        fillStyle: t.muted,
        textBaseline: 'middle',
      });
      b.rect([0, 36, w, 1], { fillStyle: t.border });
      if (ui.props.open)
        brushLabel(b, ui.PR, ui.props.text, [6, 56, w - 12], {
          font: t.font,
          fillStyle: t.muted,
          textBaseline: 'middle',
        });
    };
  },
  { focusable: true, width: 278, height: 70 }
);
export type Collapse = Interactive<CollapseProps>;
export const Collapse = CollapseLayer.surface as LayerSurface<Collapse>;

export interface DialogProps extends Styled {
  trigger: string;
  title: string;
  text: string;
  confirmText?: string;
  cancelText?: string;
  onConfirm: () => void;
  onCancel?: () => void;
}

export const DialogLayer = /* @__PURE__ */ component<DialogProps>(
  'layer',
  (scope) => {
    const base = useInteractive(scope);
    const previousKey = base.key.bind(base);
    const previousFocusChanged = base.focusChanged.bind(base);
    const ui = behavior(base, {
      popup: undefined as ReturnType<typeof showPopup> | undefined,
      finish(ok = false) {
        if (!this.popup) return;
        this.popup.remove();
        this.popup = undefined;
        if (ok) this.props.onConfirm();
        else this.props.onCancel?.();
      },
      focusChanged(v: boolean) {
        previousFocusChanged(v);
        if (!v) this.finish();
      },
      key(e: KeyboardEvent) {
        if (!this.popup) return previousKey(e);
        if (e.key === 'Escape') this.finish();
        if (e.key === 'Enter') this.finish(true);
      },
      activate() {
        const t = theme(this.props);
        this.popup = showPopup(this, {
          width: 344,
          height: 182,
          center: true,
          close: () => this.finish(),
          pick: (x, y) => {
            if (y >= 121 && y <= 161 && x >= 140 && x < 324) this.finish(x >= 235);
          },
          draw: (c) => {
            panel(c, 344, 182, t.surface, t.border);
            c.fillStyle = t.text;
            c.font = '600 18px system-ui';
            drawText(c, this.props.title, 23, 38, 300);
            c.font = '14px system-ui';
            c.fillStyle = t.muted;
            drawText(c, this.props.text, 23, 78, 300);
            c.fillStyle = t.accent;
            c.beginPath();
            c.roundRect(235, 121, 87, 40, 8);
            c.fill();
            c.textAlign = 'center';
            c.fillStyle = t.surface;
            drawText(
              c,
              this.props.confirmText ?? (this.props.locale === 'en' ? 'Confirm' : '确认'),
              278,
              141,
              78
            );
            c.fillStyle = t.text;
            drawText(
              c,
              this.props.cancelText ?? (this.props.locale === 'en' ? 'Cancel' : '取消'),
              187,
              141,
              78
            );
          },
        });
      },
    });
    ui.finish = ui.finish.bind(ui);
    return (b: Brush) => {
      const t = theme(ui.props),
        { width: w, height: h } = ui.config;
      b.circleRect([1, 1, w - 2, h - 2, 8], {
        fillStyle: ui.hovered ? t.soft : t.surface,
        strokeStyle: t.border,
        lineWidth: ui.PR,
      });
      brushLabel(b, ui.PR, ui.props.trigger, [w / 2, h / 2, w - 16], {
        fillStyle: t.text,
        font: t.font,
        textBaseline: 'middle',
        textAlign: 'center',
      });
    };
  },
  { focusable: true, width: 148, height: 42 }
);
export type Dialog = Interactive<DialogProps>;
export const Dialog = DialogLayer.surface as LayerSurface<Dialog>;

export interface TagProps extends LabelProps {
  value: boolean;
  onChange: (next: boolean) => void;
}

export const TagLayer = /* @__PURE__ */ component<TagProps>(
  'layer',
  (scope) => {
    const ui = behavior(useInteractive(scope), {
      activate() {
        this.props.onChange(!this.props.value);
      },
    });
    return (b: Brush) => {
      const { width: w, height: h } = ui.config,
        t = theme(ui.props),
        active = ui.props.value;
      b.circleRect([1, 1, w - 2, h - 2, 7], {
        fillStyle: active ? t.soft : t.surface,
        strokeStyle: active || ui.hovered ? t.accent : t.border,
        lineWidth: ui.PR,
      });
      brushLabel(b, ui.PR, (active ? '✓  ' : '') + ui.props.text, [w / 2, h / 2, w - 15], {
        font: t.font,
        textAlign: 'center',
        textBaseline: 'middle',
        fillStyle: active ? t.accent : t.text,
      });
    };
  },
  { focusable: true, width: 96, height: 32 }
);
export type Tag = Interactive<TagProps>;
export const Tag = TagLayer.surface as LayerSurface<Tag>;

export const TooltipLayer = /* @__PURE__ */ component<LabelProps & { tip: string }>(
  'layer',
  (scope) => {
    const ui = behavior(useInteractive(scope), { activate() {} });
    return (b: Brush) => {
      const { width: w, height: h } = ui.config,
        t = theme(ui.props);
      const y = h - 17;
      brushLabel(b, ui.PR, ui.props.text, [w / 2, y, w - 12], {
        textBaseline: 'middle',
        textAlign: 'center',
        fillStyle: t.accent,
        font: t.font,
      });
      if (ui.hovered || ui.focused) {
        const tw = Math.min(w, brushMeasure(b, ui.PR, t.font)(ui.props.tip) + 26);
        b.circleRect([(w - tw) / 2, 1, tw, h - 39, 7], { fillStyle: t.text });
        b.poly(
          [
            [w / 2 - 5, h - 39],
            [w / 2 + 5, h - 39],
            [w / 2, h - 33],
          ],
          { fillStyle: t.text }
        );
        brushLabel(b, ui.PR, ui.props.tip, [w / 2, (h - 38) / 2, tw - 14], {
          font: t.font,
          textAlign: 'center',
          textBaseline: 'middle',
          fillStyle: t.surface,
        });
      }
    };
  },
  { focusable: true, width: 120, height: 36 }
);
export type Tooltip = Interactive<LabelProps & { tip: string }>;
export const Tooltip = TooltipLayer.surface as LayerSurface<Tooltip>;

export const SpinnerLayer = /* @__PURE__ */ component<Styled>(
  'layer',
  (scope) => {
    const frame = scope.signal(0);
    const ui = behavior(scope.node, { handle: undefined as ReturnType<typeof setInterval> | undefined });
    scope.onMount(() => {
      if (typeof window === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
        return;
      ui.handle = setInterval(() => {
        if (document.hidden || ui.props.motion === false) return;
        let current: RenderNode = ui;
        while (current.renderParent) {
          const parent: RenderNode = current.renderParent;
          if (
            !parent.placedChildren.some(
              (p) => p.child === current && p.y + current.config.height > 0 && p.y < parent.config.height
            )
          )
            return;
          current = parent;
        }
        frame.value = (frame.value + 1) % 12;
      }, 90);
    });
    scope.onCleanup(() => {
      clearInterval(ui.handle);
    });
    return (b: Brush) => {
      const { width: w, height: h } = ui.config,
        t = theme(ui.props);
      const r = Math.min(w, h) * 0.35;
      for (let i = 0; i < 12; i++) {
        const a = (Math.PI * (i + frame.value)) / 6;
        b.circle([w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r, r * 0.2], {
          fillStyle: t.accent,
          globalAlpha: (i + 1) / 12,
        });
      }
    };
  },
  { width: 32, height: 32 }
);
export type Spinner = RenderNode<Styled>;
export const Spinner = SpinnerLayer.surface as LayerSurface<Spinner>;

export interface Branch {
  id: string;
  label: string;
  children?: Branch[];
}
export interface TreeProps extends Styled {
  items: Branch[];
  value: string;
  onChange: (id: string) => void;
}

export const TreeLayer = /* @__PURE__ */ component<TreeProps>(
  'layer',
  (scope) => {
    const base = useInteractive(scope);
    const previousKey = base.key.bind(base);
    const ui = behavior(base, {
      closed: new Set<string>(),
      position: 0,
      rows() {
        const result: { node: Branch; depth: number }[] = [];
        const visit = (nodes: Branch[], depth: number) => {
          for (const node of nodes) {
            result.push({ node, depth });
            if (!this.closed.has(node.id) && node.children) visit(node.children, depth + 1);
          }
        };
        visit(this.props.items, 0);
        return result;
      },
      activate(_: number, y: number) {
        const i = Math.floor(y / 26),
          row = this.rows()[i];
        if (!row) return;
        this.position = i;
        const { node } = row;
        if (node.children?.length) {
          if (this.closed.has(node.id)) this.closed.delete(node.id);
          else this.closed.add(node.id);
        } else this.props.onChange(node.id);
        this.invalidate();
      },
      key(e: KeyboardEvent) {
        if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
          e.preventDefault();
          if (e.key === 'Enter' || e.key === ' ') this.activate(0, this.position * 26 + 13);
          else
            this.position = Math.max(
              0,
              Math.min(this.rows().length - 1, this.position + (e.key === 'ArrowDown' ? 1 : -1))
            );
          this.invalidate();
        } else previousKey(e);
      },
    });
    return (b: Brush) => {
      const t = theme(ui.props);
      ui.rows().forEach(({ node, depth }, i) => {
        const active = node.id === ui.props.value;
        if (active || (ui.focused && i === ui.position))
          b.circleRect([0, i * 26, ui.config.width, 25, 5], { fillStyle: t.soft });
        const prefix = node.children?.length ? (ui.closed.has(node.id) ? '▸  ' : '▾  ') : '    ';
        brushLabel(
          b,
          ui.PR,
          prefix + node.label,
          [7 + depth * 18, i * 26 + 13, ui.config.width - depth * 18 - 14],
          {
            font: t.font,
            fillStyle: active ? t.accent : t.text,
            textBaseline: 'middle',
          }
        );
      });
    };
  },
  { focusable: true, width: 260, height: 220 }
);
export type Tree = Interactive<TreeProps>;
export const Tree = TreeLayer.surface as LayerSurface<Tree>;
