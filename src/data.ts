import { component, type LayerScope, type LayerSurface } from 'motmot/runtime';
import type { RenderNode } from 'motmot/core';
import { behavior } from './behavior';

import { Brush } from 'motmot/core';
import { drawText, layoutText, metrics } from 'motmot-text';
import { Styled, Theme, theme } from './theme';

type Context = CanvasRenderingContext2D;

// Lay out and measure in logical pixels, including on fractional-DPR displays.
function useDataView<P extends Styled>(scope: LayerScope<P>) {
  const base = scope.node;
  const contract = base as typeof base & { paint(c: Context, t: Theme, w: number, h: number): void };
  const ui = contract;
  const paint = (b: Brush) => {
    const { width, height } = ui.config;
    if (!width || !height) return;
    const c = b.ctx;
    c.save();
    try {
      c.scale(ui.PR, ui.PR);
      c.textBaseline = 'middle';
      c.textAlign = 'left';
      c.lineCap = c.lineJoin = 'round';
      if (ui.props.disabled) c.globalAlpha *= 0.5;
      ui.paint(c, theme(ui.props), width, height);
    } finally {
      c.restore();
    }
  };
  return { ui, paint };
}

function font(t: Theme, size?: number, weight = 500) {
  const body = t.font.replace(/([\d.]+)pr\b/g, '$1px');
  return size ? body.replace(/^.*?[\d.]+px/, weight + ' ' + size + 'px') : body;
}

function box(c: Context, w: number, h: number, t: Theme) {
  c.beginPath();
  c.roundRect(0.5, 0.5, w - 1, h - 1, 10);
  c.fillStyle = t.surface;
  c.fill();
  c.lineWidth = 1;
  c.strokeStyle = t.border;
  c.stroke();
}

function dot(c: Context, x: number, y: number, radius: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, radius, 0, Math.PI * 2);
  c.fill();
}

export interface CardProps extends Styled {
  title: string;
  /** Optional wrapped body text, painted before the default slot. */
  description?: string;
  /** Secondary text aligned to the end of the header. */
  extra?: string;
}

export const CardLayer = /* @__PURE__ */ component<CardProps>(
  'layer',
  (scope) => {
    const { ui: base, paint: paintBase } = useDataView(scope);
    const ui = behavior(base, {
      /**
       * The default slot clips to this area. Position children within these logical
       * bounds so their hit regions match the visible content.
       * @example
       * panel({ title: 'Usage' }).slot(node => {
       *   if (!(node instanceof Card)) return;
       *   const { x, y, width, height } = node.bodyBounds;
       *   const amount = useRenderNode(Statistic, { key: 'quota', width, height });
       *   amount({ title: 'Storage', value: 42, suffix: ' GB' }).paste({ x, y });
       * }).paste();
       */
      get bodyBounds() {
        const { width, height } = this.config;
        const header = Math.min(40, Math.max(26, height * 0.4));
        return {
          x: 12,
          y: header + 8,
          width: Math.max(0, width - 24),
          height: Math.max(0, height - header - 16),
        };
      },
      paint(c: Context, t: Theme, w: number, h: number) {
        const { title, description, extra } = this.props;
        const body = this.bodyBounds;
        const header = Math.min(h, body.y - 8);
        box(c, w, h, t);
        c.font = font(t, 12);
        const right = extra && w >= 100 ? Math.min(body.width * 0.4, metrics(c, extra).width) : 0;
        if (right && extra) {
          c.fillStyle = t.accent;
          c.textAlign = 'right';
          drawText(c, extra, w - 12, header / 2, right);
          c.textAlign = 'left';
        }
        c.font = font(t, 15, 600);
        c.fillStyle = t.text;
        drawText(c, title, 12, header / 2, body.width - (right ? right + 10 : 0));
        if (!body.width || !body.height) return;
        c.fillStyle = t.border;
        c.fillRect(1, Math.round(header), w - 2, 1);
        c.beginPath();
        c.rect(body.x, body.y, body.width, body.height);
        c.clip();
        if (description) {
          c.font = font(t);
          c.fillStyle = t.muted;
          const { lines } = layoutText(description, {
            width: body.width,
            measure: (s) => metrics(c, s).width,
          });
          const count = Math.min(lines.length, Math.max(1, Math.floor(body.height / 18)));
          for (let i = 0; i < count; i++) {
            const more = i + 1 === count && count < lines.length;
            const text = lines[i].text.trim() + (more ? '…' : '');
            drawText(c, text, body.x, body.y + body.height / 2 + (i - (count - 1) / 2) * 18, body.width);
          }
        }
        // The Motmot brush and child placements already apply their pixel ratio.
        c.scale(1 / this.PR, 1 / this.PR);
        this.slot();
      },
    });
    return paintBase;
  },
  { width: 300, height: 160 }
);
export type Card = RenderNode<CardProps> & {
  readonly bodyBounds: { x: number; y: number; width: number; height: number };
};
export const Card = CardLayer.surface as LayerSurface<Card>;

export interface StatisticProps extends Styled {
  title: string;
  value: number | string;
  prefix?: string;
  suffix?: string;
  precision?: number;
  /** Signed percentage change. Pass 12.5 to display a rise of 12.5%. */
  trend?: number;
}

const formats = new Map<string, Intl.NumberFormat>();
function format(value: number, locale: string, precision?: number) {
  if (!Number.isFinite(value)) return '—';
  const digits = precision == null ? undefined : Math.max(0, Math.min(20, Math.trunc(precision) || 0));
  const key = locale + '/' + digits;
  let formatter = formats.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits ?? 20,
    });
    formats.set(key, formatter);
  }
  return formatter.format(value);
}

export const StatisticLayer = /* @__PURE__ */ component<StatisticProps>(
  'layer',
  (scope) => {
    const { ui: base, paint: paintBase } = useDataView(scope);
    const ui = behavior(base, {
      paint(c: Context, t: Theme, w: number, h: number) {
        const { title, value, prefix = '', suffix = '', precision, trend, locale = 'zh-CN' } = this.props;
        const text = typeof value === 'string' ? value : format(value, locale, precision);
        const line = h < 44 ? 0 : Math.min(20, h * 0.22);
        const high = h / 2 - line;
        let available = w;
        if (line && w >= 110 && trend != null && Number.isFinite(trend)) {
          const color = trend < 0 ? '#d45048' : trend > 0 ? t.accent : t.muted;
          const delta = (trend > 0 ? '+' : '') + format(trend, locale) + '%';
          c.font = font(t, 12, 600);
          const width = Math.min(w * 0.43, metrics(c, delta).width + 16);
          available -= width + 10;
          c.fillStyle = color;
          c.beginPath();
          c.roundRect(w - width, high - 10, width, 20, 10);
          c.save();
          c.globalAlpha *= 0.1;
          c.fill();
          c.restore();
          c.textAlign = 'center';
          drawText(c, delta, w - width / 2, high, width - 12);
          c.textAlign = 'left';
        }
        if (line) {
          c.fillStyle = t.muted;
          c.font = font(t);
          drawText(c, title, 0, high, available);
        }
        const amount = prefix + text + suffix;
        const size = Math.max(12, Math.min(32, Math.floor(h * (line ? 0.37 : 0.72))));
        c.font = font(t, size, 640);
        const width = metrics(c, amount).width;
        if (width > w) c.font = font(t, Math.max(12, Math.floor((size * w) / width)), 640);
        c.fillStyle = t.text;
        drawText(c, amount, 0, h / 2 + line * 0.78, w);
      },
    });
    return paintBase;
  },
  { width: 220, height: 92 }
);
export type Statistic = RenderNode<StatisticProps>;
export const Statistic = StatisticLayer.surface as LayerSurface<Statistic>;

export interface EmptyProps extends Styled {
  title?: string;
  description?: string;
}
export interface ResultProps extends Styled {
  title: string;
  description?: string;
  status?: 'success' | 'warning' | 'error' | 'info';
}

function useMessage<P extends EmptyProps>(scope: LayerScope<P>) {
  const { ui: base, paint: paintBase } = useDataView(scope);
  const contract = base as typeof base & { symbol(c: Context, t: Theme): void };
  const ui = behavior(contract, {
    paint(c: Context, t: Theme, w: number, h: number) {
      const { title, description, locale } = this.props;
      const primary = title || description || (locale === 'en' ? 'No data' : '暂无数据');
      const detail = title && description && h >= 44;
      const labels = detail ? 40 : 20;
      const icon = Math.min(44, w, h - labels - 8);
      const size = icon >= 20 ? icon + 8 : 0;
      const top = (h - size - labels) / 2;
      if (size) {
        c.save();
        c.translate(w / 2, top + icon / 2);
        c.scale(icon / 44, icon / 44);
        this.symbol(c, t);
        c.restore();
      }
      c.textAlign = 'center';
      c.font = title ? font(t, 15, 600) : font(t);
      c.fillStyle = title ? t.text : t.muted;
      drawText(c, primary, w / 2, top + size + 10, w);
      if (detail) {
        c.font = font(t);
        c.fillStyle = t.muted;
        drawText(c, description, w / 2, top + size + 30, w);
      }
    },
  });
  return { ui, paint: paintBase };
}

export const EmptyLayer = /* @__PURE__ */ component<EmptyProps>(
  'layer',
  (scope) => {
    const { ui: base, paint: paintBase } = useMessage(scope);
    const ui = behavior(base, {
      symbol(c: Context, t: Theme) {
        // A sheet of paper resting inside an open inbox.
        c.fillStyle = t.soft;
        c.strokeStyle = t.accent;
        c.lineWidth = 1.6;
        const tray = new Path2D('M-20 4L-15 -7H15L20 4V14Q20 17 17 17H-17Q-20 17 -20 14Z');
        c.fill(tray);
        c.stroke(tray);
        c.fillStyle = t.surface;
        c.beginPath();
        c.roundRect(-11, -17, 22, 27, 3);
        c.fill();
        c.stroke();
        c.stroke(new Path2D('M-6 -10H6M-6 -5H2'));
        const front = new Path2D('M-20 3H-8L-5 8H5L8 3H20V14Q20 17 17 17H-17Q-20 17 -20 14Z');
        c.fillStyle = t.soft;
        c.fill(front);
        c.stroke(front);
      },
    });
    return paintBase;
  },
  { width: 260, height: 150 }
);
export type Empty = RenderNode<EmptyProps>;
export const Empty = EmptyLayer.surface as LayerSurface<Empty>;

const symbols = {
  success: 'M-7 0L-2 5L8 -6',
  error: 'M-6 -6L6 6M-6 6L6 -6',
  warning: 'M0 -8V1M0 7V7.1',
  info: 'M0 8V-1M0 -7V-7.1',
};

export const ResultLayer = /* @__PURE__ */ component<ResultProps>(
  'layer',
  (scope) => {
    const { ui: base, paint: paintBase } = useMessage(scope);
    const ui = behavior(base, {
      symbol(c: Context, t: Theme) {
        const status = this.props.status ?? 'success';
        const color = { success: '#16865e', error: '#c14036', warning: '#bc710d', info: t.accent }[status];
        c.save();
        c.globalAlpha *= 0.12;
        dot(c, 0, 0, 22, color);
        c.restore();
        dot(c, 0, 0, 17, color);
        c.strokeStyle = '#fff';
        c.lineWidth = 3;
        c.stroke(new Path2D(symbols[status]));
      },
    });
    return paintBase;
  },
  { width: 320, height: 200 }
);
export type Result = RenderNode<ResultProps>;
export const Result = ResultLayer.surface as LayerSurface<Result>;

export interface DescriptionsProps extends Styled {
  items: readonly { label: string; value: string }[];
}
export interface TimelineProps extends Styled {
  items: readonly { label: string; time?: string; status?: 'done' | 'active' | 'pending' }[];
}

// Reserve the last line for an explicit overflow count rather than overlapping rows.
function rows(count: number, height: number) {
  const capacity = Math.max(1, Math.floor(height / 22));
  const total = Math.min(count, capacity);
  const shown = count > capacity ? capacity - 1 : count;
  return { shown, total, step: height / total };
}

export const DescriptionsLayer = /* @__PURE__ */ component<DescriptionsProps>(
  'layer',
  (scope) => {
    const { ui: base, paint: paintBase } = useDataView(scope);
    const ui = behavior(base, {
      paint(c: Context, t: Theme, w: number, h: number) {
        const { items } = this.props;
        if (!items.length) return;
        const { shown, total, step } = rows(items.length, h);
        const split = Math.round(w * 0.36);
        box(c, w, h, t);
        c.beginPath();
        c.roundRect(1, 1, Math.max(0, w - 2), Math.max(0, h - 2), 9);
        c.clip();
        c.font = font(t);
        c.fillStyle = t.soft;
        c.fillRect(0, 0, split, step * shown);
        for (let i = 0; i < total; i++) {
          const y = step * (i + 0.5);
          c.fillStyle = t.border;
          if (i) c.fillRect(0, Math.round(step * i), w, 1);
          c.fillStyle = t.muted;
          if (i === shown) {
            c.textAlign = 'center';
            drawText(c, '+' + (items.length - shown), w / 2, y, w - 12);
            break;
          }
          drawText(c, items[i].label, 10, y, split - 20);
          c.fillStyle = t.text;
          drawText(c, items[i].value, split + 10, y, w - split - 20);
        }
      },
    });
    return paintBase;
  },
  { width: 320, height: 180 }
);
export type Descriptions = RenderNode<DescriptionsProps>;
export const Descriptions = DescriptionsLayer.surface as LayerSurface<Descriptions>;

export const TimelineLayer = /* @__PURE__ */ component<TimelineProps>(
  'layer',
  (scope) => {
    const { ui: base, paint: paintBase } = useDataView(scope);
    const ui = behavior(base, {
      paint(c: Context, t: Theme, w: number, h: number) {
        const { items } = this.props;
        if (!items.length) return;
        const { shown, total, step } = rows(items.length, h);
        const x = 10;
        if (shown > 1) {
          c.fillStyle = t.border;
          c.fillRect(x - 1, step / 2, 2, step * (shown - 1));
        }
        for (let i = 0; i < total; i++) {
          const y = (i + 0.5) * step;
          c.font = font(t);
          c.fillStyle = t.muted;
          if (i === shown) {
            drawText(c, '+' + (items.length - shown), 28, y, w - 28);
            break;
          }
          const { label, time, status = 'done' } = items[i];
          if (status === 'active') {
            dot(c, x, y, 9, t.soft);
            dot(c, x, y, 5, t.accent);
          } else if (status === 'done') {
            dot(c, x, y, 6.5, t.accent);
            c.beginPath();
            c.moveTo(x - 3, y);
            c.lineTo(x - 1, y + 2);
            c.lineTo(x + 3, y - 2);
            c.lineWidth = 1.5;
            c.strokeStyle = t.surface;
            c.stroke();
          } else {
            dot(c, x, y, 5, t.border);
            dot(c, x, y, 3, t.surface);
          }
          let limit = w - 28;
          if (time) {
            c.font = font(t, 12);
            c.fillStyle = t.muted;
            c.textAlign = 'right';
            const width = drawText(c, time, w, y, limit * 0.42).width;
            c.textAlign = 'left';
            limit -= width + 10;
          }
          c.font = status === 'active' ? font(t, 14, 600) : font(t);
          c.fillStyle = status === 'active' ? t.accent : status === 'done' ? t.text : t.muted;
          drawText(c, label, 28, y, limit);
        }
      },
    });
    return paintBase;
  },
  { width: 300, height: 220 }
);
export type Timeline = RenderNode<TimelineProps>;
export const Timeline = TimelineLayer.surface as LayerSurface<Timeline>;
