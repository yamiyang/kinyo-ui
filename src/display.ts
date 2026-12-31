import { brushMeasure, brushLabel, graphemes, drawText } from 'motmot-text';
import { Brush, Element, ElementConfig } from 'motmot/core';
import { Interactive } from './focus';
import { theme, Styled } from './theme';
import { panel, showPopup } from './popup';

abstract class Display<P extends Styled> extends Element<P> {
  constructor(config: ElementConfig = {}) {
    super({ alpha: true, ...config });
  }
}
export interface LabelProps extends Styled {
  text: string;
}
export class Avatar extends Display<LabelProps> {
  render() {
    return (b: Brush) => {
      const { width: w, height: h } = this.config,
        t = theme(this.props);
      b.circle([w / 2, h / 2, Math.min(w, h) / 2], { fillStyle: t.soft });
      brushLabel(b, this.PR, graphemes(this.props.text).slice(0, 2).join(''), [w / 2, h / 2, w * 0.8], {
        font: '600 ' + Math.round(h * 0.37) + 'pr system-ui',
        fillStyle: t.accent,
        textAlign: 'center',
        textBaseline: 'middle',
      });
    };
  }
}
export class Divider extends Display<LabelProps> {
  render() {
    return (b: Brush) => {
      const { width: w, height: h } = this.config,
        t = theme(this.props),
        l = Math.max(0, (w - brushMeasure(b, this.PR, t.font)(this.props.text)) / 2 - 14);
      b.lines(
        [
          [0, h / 2, l, h / 2],
          [w - l, h / 2, w, h / 2],
        ],
        { strokeStyle: t.border, lineWidth: this.PR }
      );
      brushLabel(b, this.PR, this.props.text, [w / 2, h / 2, w - 12], {
        font: t.font,
        fillStyle: t.muted,
        textAlign: 'center',
        textBaseline: 'middle',
      });
    };
  }
}
export class Skeleton extends Display<Styled & { rows?: number }> {
  render() {
    return (b: Brush) => {
      const t = theme(this.props),
        n = Math.max(1, this.props.rows ?? 3),
        h = this.config.height / n;
      for (let i = 0; i < n; i++)
        b.circleRect(
          [
            0,
            i * h + 4,
            this.config.width * (i === n - 1 ? 0.57 : i === 0 ? 0.76 : 1),
            Math.max(2, h - 8),
            5,
          ],
          { fillStyle: t.border, globalAlpha: 0.56 }
        );
    };
  }
}
export class Alert extends Display<LabelProps & { type?: 'info' | 'success' | 'warning' | 'error' }> {
  render() {
    return (b: Brush) => {
      const { width: w, height: h } = this.config,
        t = theme(this.props);
      const kind = this.props.type ?? 'info',
        color = { info: t.accent, success: '#15865f', warning: '#b76b09', error: '#c14036' }[kind];
      b.circleRect([0, 0, w, h, 9], { fillStyle: color, globalAlpha: 0.1 });
      b.circle([22, h / 2, 9], { fillStyle: color });
      brushLabel(b, this.PR, kind === 'info' ? 'i' : kind === 'success' ? '✓' : '!', [22, h / 2], {
        font: 'bold 13pr system-ui',
        textBaseline: 'middle',
        textAlign: 'center',
        fillStyle: '#fff',
      });
      brushLabel(b, this.PR, this.props.text, [40, h / 2, w - 50], {
        fillStyle: t.text,
        font: t.font,
        textBaseline: 'middle',
      });
    };
  }
}
export interface NavProps extends Styled {
  items: readonly string[];
  value: number;
  onChange: (index: number) => void;
}
export class Breadcrumb extends Interactive<NavProps> {
  activate(x: number) {
    const n = this.props.items.length;
    const i = Math.floor((x / this.config.width) * n);
    if (i < n) this.props.onChange(i);
  }
  key(e: KeyboardEvent) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      this.props.onChange(
        Math.min(
          this.props.items.length - 1,
          Math.max(0, this.props.value + (e.key === 'ArrowRight' ? 1 : -1))
        )
      );
    } else super.key(e);
  }
  render() {
    return (b: Brush) => {
      const t = theme(this.props),
        w = this.config.width / this.props.items.length,
        y = this.config.height / 2;
      this.props.items.forEach((item, i) => {
        brushLabel(b, this.PR, item, [w * (i + 0.5), y, w - 16], {
          textAlign: 'center',
          textBaseline: 'middle',
          font: t.font,
          fillStyle: i === this.props.value ? t.accent : t.muted,
        });
        if (i)
          brushLabel(b, this.PR, '/', [w * i, y], {
            textAlign: 'center',
            textBaseline: 'middle',
            fillStyle: t.border,
            font: t.font,
          });
      });
    };
  }
}
export class Steps extends Breadcrumb {
  render() {
    return (b: Brush) => {
      const t = theme(this.props),
        w = this.config.width / this.props.items.length;
      this.props.items.forEach((item, i) => {
        const x = (i + 0.5) * w,
          done = i <= this.props.value;
        if (i) b.rect([x - w + 16, 13, w - 32, 2], { fillStyle: done ? t.accent : t.border });
        b.circle([x, 14, 12], { fillStyle: done ? t.accent : t.soft });
        brushLabel(b, this.PR, String(i + 1), [x, 14], {
          font: t.font,
          fillStyle: done ? t.surface : t.muted,
          textBaseline: 'middle',
          textAlign: 'center',
        });
        brushLabel(b, this.PR, item, [x, 42, w - 4], {
          font: t.font,
          textBaseline: 'middle',
          textAlign: 'center',
          fillStyle: done ? t.text : t.muted,
        });
      });
    };
  }
}
export interface CollapseProps extends Styled {
  title: string;
  text: string;
  open: boolean;
  onChange: (open: boolean) => void;
}
export class Collapse extends Interactive<CollapseProps> {
  activate() {
    this.props.onChange(!this.props.open);
  }
  render() {
    return (b: Brush) => {
      const t = theme(this.props),
        w = this.config.width;
      brushLabel(b, this.PR, this.props.title, [6, 18, w - 36], {
        font: t.font,
        fillStyle: t.text,
        textBaseline: 'middle',
      });
      brushLabel(b, this.PR, this.props.open ? '−' : '+', [w - 23, 18], {
        font: '18pr system-ui',
        fillStyle: t.muted,
        textBaseline: 'middle',
      });
      b.rect([0, 36, w, 1], { fillStyle: t.border });
      if (this.props.open)
        brushLabel(b, this.PR, this.props.text, [6, 56, w - 12], {
          font: t.font,
          fillStyle: t.muted,
          textBaseline: 'middle',
        });
    };
  }
}

export interface DialogProps extends Styled {
  trigger: string;
  title: string;
  text: string;
  confirmText?: string;
  cancelText?: string;
  onConfirm: () => void;
  onCancel?: () => void;
}
export class Dialog extends Interactive<DialogProps> {
  private popup?: ReturnType<typeof showPopup>;
  private finish = (ok = false) => {
    if (!this.popup) return;
    this.popup.remove();
    this.popup = undefined;
    if (ok) this.props.onConfirm();
    else this.props.onCancel?.();
  };
  focusChanged(v: boolean) {
    super.focusChanged(v);
    if (!v) this.finish();
  }
  key(e: KeyboardEvent) {
    if (!this.popup) return super.key(e);
    if (e.key === 'Escape') this.finish();
    if (e.key === 'Enter') this.finish(true);
  }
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
        drawText(c, this.props.cancelText ?? (this.props.locale === 'en' ? 'Cancel' : '取消'), 187, 141, 78);
      },
    });
  }
  render() {
    return (b: Brush) => {
      const t = theme(this.props),
        { width: w, height: h } = this.config;
      b.circleRect([1, 1, w - 2, h - 2, 8], {
        fillStyle: this.state.hover ? t.soft : t.surface,
        strokeStyle: t.border,
        lineWidth: this.PR,
      });
      brushLabel(b, this.PR, this.props.trigger, [w / 2, h / 2, w - 16], {
        fillStyle: t.text,
        font: t.font,
        textBaseline: 'middle',
        textAlign: 'center',
      });
    };
  }
}

export interface TagProps extends LabelProps {
  value: boolean;
  onChange: (next: boolean) => void;
}
export class Tag extends Interactive<TagProps> {
  activate() {
    this.props.onChange(!this.props.value);
  }
  render() {
    return (b: Brush) => {
      const { width: w, height: h } = this.config,
        t = theme(this.props),
        active = this.props.value;
      b.circleRect([1, 1, w - 2, h - 2, 7], {
        fillStyle: active ? t.soft : t.surface,
        strokeStyle: active || this.state.hover ? t.accent : t.border,
        lineWidth: this.PR,
      });
      brushLabel(b, this.PR, (active ? '✓  ' : '') + this.props.text, [w / 2, h / 2, w - 15], {
        font: t.font,
        textAlign: 'center',
        textBaseline: 'middle',
        fillStyle: active ? t.accent : t.text,
      });
    };
  }
}

export class Tooltip extends Interactive<LabelProps & { tip: string }> {
  activate() {}
  render() {
    return (b: Brush) => {
      const { width: w, height: h } = this.config,
        t = theme(this.props);
      const y = h - 17;
      brushLabel(b, this.PR, this.props.text, [w / 2, y, w - 12], {
        textBaseline: 'middle',
        textAlign: 'center',
        fillStyle: t.accent,
        font: t.font,
      });
      if (this.state.hover || this.state.focused) {
        const tw = Math.min(w, brushMeasure(b, this.PR, t.font)(this.props.tip) + 26);
        b.circleRect([(w - tw) / 2, 1, tw, h - 39, 7], { fillStyle: t.text });
        b.poly(
          [
            [w / 2 - 5, h - 39],
            [w / 2 + 5, h - 39],
            [w / 2, h - 33],
          ],
          { fillStyle: t.text }
        );
        brushLabel(b, this.PR, this.props.tip, [w / 2, (h - 38) / 2, tw - 14], {
          font: t.font,
          textAlign: 'center',
          textBaseline: 'middle',
          fillStyle: t.surface,
        });
      }
    };
  }
}

export class Spinner extends Display<Styled> {
  state = { frame: 0 };
  private handle?: ReturnType<typeof setInterval>;
  created() {
    if (typeof window === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
      return;
    this.handle = setInterval(() => {
      if (document.hidden || this.props.motion === false) return;
      let current: Element = this;
      while (current.view.parent) {
        const parent: Element = current.view.parent;
        if (
          !parent.view.placements.some(
            (p) => p.child === current && p.y + current.config.height > 0 && p.y < parent.config.height
          )
        )
          return;
        current = parent;
      }
      void this.setState({ frame: (this.state.frame + 1) % 12 });
    }, 90);
  }
  destroyed() {
    clearInterval(this.handle);
  }
  render() {
    return (b: Brush) => {
      const { width: w, height: h } = this.config,
        t = theme(this.props);
      const r = Math.min(w, h) * 0.35;
      for (let i = 0; i < 12; i++) {
        const a = (Math.PI * (i + this.state.frame)) / 6;
        b.circle([w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r, r * 0.2], {
          fillStyle: t.accent,
          globalAlpha: (i + 1) / 12,
        });
      }
    };
  }
}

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
export class Tree extends Interactive<TreeProps> {
  private closed = new Set<string>();
  private position = 0;
  private rows() {
    const result: { node: Branch; depth: number }[] = [];
    const visit = (nodes: Branch[], depth: number) => {
      for (const node of nodes) {
        result.push({ node, depth });
        if (!this.closed.has(node.id) && node.children) visit(node.children, depth + 1);
      }
    };
    visit(this.props.items, 0);
    return result;
  }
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
  }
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
    } else super.key(e);
  }
  render() {
    return (b: Brush) => {
      void this.state.revision;
      const t = theme(this.props);
      this.rows().forEach(({ node, depth }, i) => {
        const active = node.id === this.props.value;
        if (active || (this.state.focused && i === this.position))
          b.circleRect([0, i * 26, this.config.width, 25, 5], { fillStyle: t.soft });
        const prefix = node.children?.length ? (this.closed.has(node.id) ? '▸  ' : '▾  ') : '    ';
        brushLabel(
          b,
          this.PR,
          prefix + node.label,
          [7 + depth * 18, i * 26 + 13, this.config.width - depth * 18 - 14],
          {
            font: t.font,
            fillStyle: active ? t.accent : t.text,
            textBaseline: 'middle',
          }
        );
      });
    };
  }
}
