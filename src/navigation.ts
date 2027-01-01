import { component, type LayerSurface } from 'motmot/runtime';

import { behavior } from './behavior';
import { useInteractive, type Interactive } from './focus';
import type { Brush } from 'motmot/core';
import { drawText } from 'motmot-text';
import { type ChoiceProps, option } from './choice';

import { canAnimate, SpringTracks } from './motion';
import { theme } from './theme';

export interface NavigationBarProps extends ChoiceProps {
  /** Expand the floating capsule into a bar spanning the available canvas. */
  expanded?: boolean;
  /** Preferred item sizes in logical pixels. They shrink together on narrow canvases. */
  itemWidths?: readonly number[];
  /** Centre of the links in logical pixels, excluding any side actions. */
  center?: number;
  /** Surface of the expanded header. Defaults to the theme surface. */
  background?: string;
}
type Item = ReturnType<typeof option> & { x: number; y: number; w: number; h: number };
type Pointer = { x: number; y: number };
const contains = (item: Item, point: Pointer) =>
  point.x >= item.x && point.x < item.x + item.w && point.y >= item.y && point.y < item.y + item.h;

/**
 * The same painter can be embedded in a parent that already owns keyboard
 * focus and input. Keep one instance per bar. Coordinates are logical pixels.
 */
export class NavigationBarPainter {
  private tracks = new SpringTracks();
  private previousWidth = 0;
  private previousCount = 0;
  private items: Item[] = [];
  private hover?: Item;
  private hoverOpacity = 0;
  hit(x: number, y: number) {
    return this.items.find((item) => contains(item, { x, y }));
  }

  paint(c: CanvasRenderingContext2D, w: number, h: number, props: NavigationBarProps, pointer?: Pointer) {
    const options = props.options.map(option);
    this.items = [];
    const tracks = this.tracks;
    tracks.moving = false;
    const snap = !canAnimate(props) || this.previousWidth !== w || this.previousCount !== options.length;
    this.previousWidth = w;
    this.previousCount = options.length;
    const expanded = tracks.sample('bar', props.expanded ? 1 : 0, 26, snap);
    if (w <= 0 || h <= 0 || !options.length) {
      this.hover = undefined;
      this.hoverOpacity = 0;
      return { items: this.items, expanded, moving: false };
    }
    const t = theme(props);
    const pill = Math.min(48, h, w);
    const pad = pill / 8;
    const row = pill - 2 * pad;
    const widths = options.map((_, i) => {
      const size = props.itemWidths?.[i];
      return size && Number.isFinite(size) && size > 0 ? size : 76;
    });
    const total = widths.reduce((sum, width) => sum + width, 0);
    const span = Math.min(w - 2 * pad, total);
    const left = Math.max(pad, Math.min((props.center ?? w / 2) - span / 2, w - span - pad));
    const targetHeight = Math.min(h, row + pad);
    let next = left;
    this.items = options.map((item, i) => {
      const x = next;
      const width = (widths[i] * span) / total;
      next += width;
      return { ...item, x, y: (h - targetHeight) / 2, w: width, h: targetHeight };
    });
    const selected = this.items.find((item) => item.value === props.value);
    const off = snap || !selected;
    // Both edges respond to the target's actual width. Hit boxes never follow the ink.
    const x = w * tracks.sample('left', (selected?.x ?? left) / w, 30, off);
    const end = w * tracks.sample('right', ((selected?.x ?? left) + (selected?.w ?? 0)) / w, 30, off);
    const k = 1 - expanded;
    const outerX = (left - pad) * k;
    const outerY = ((h - pill) * k) / 2;
    const outerW = w + (span + 2 * pad - w) * k;
    const outerH = h - outerY * 2;
    const cy = h / 2;
    const arc = (row * (1 + k)) / 4;
    const box = (x: number, y: number, width: number, height: number, radius: number) => {
      c.beginPath();
      c.roundRect(x, y, width, height, Math.max(0, Math.min(width / 2, height / 2, radius)));
    };
    c.save();
    if (props.disabled) c.globalAlpha *= 0.5;
    const alpha = c.globalAlpha;
    // At rest the two semicircles share a centre and an exact inset on every side.
    box(outerX, outerY, outerW, outerH, (arc + pad) * k);
    c.save();
    if (k > 0) {
      const pr = c.getTransform().a;
      c.shadowColor = 'rgba(0,0,0,0.12)';
      c.shadowOffsetY = 1.5 * pr * k;
      c.shadowBlur = 4 * pr * k;
    }
    c.fillStyle = t.surface;
    c.fill();
    c.restore();
    c.fillStyle = props.background ?? t.surface;
    c.globalAlpha = alpha * expanded;
    c.fill();
    c.strokeStyle = t.border;
    c.lineWidth = 1;
    c.globalAlpha = alpha * k;
    c.stroke();
    c.fillStyle = t.border;
    c.globalAlpha = alpha * expanded;
    c.fillRect(outerX, h - outerY - 1, outerW, 1);
    c.globalAlpha = alpha;

    const hot = pointer && !props.disabled ? this.hit(pointer.x, pointer.y) : undefined;
    // A single preview follows the pointer. Fade in at the entry position
    // instead of flying across the bar from the previous exit.
    const preview = hot && hot !== selected && !hot.disabled ? hot : undefined;
    const first = snap || this.hoverOpacity === 0;
    this.hoverOpacity = tracks.sample('hover', preview ? 1 : 0, 40, snap);
    if (preview) this.hover = preview;
    if (this.hover && (preview || this.hoverOpacity > 0)) {
      const hx = w * tracks.sample('hoverX', this.hover.x / w, 38, first);
      const hw = w * tracks.sample('hoverW', this.hover.w / w, 38, first);
      box(hx, cy - row / 2, hw, row, arc);
      c.fillStyle = t.soft;
      c.globalAlpha = alpha * this.hoverOpacity * 0.55;
      c.fill();
      c.globalAlpha = alpha;
    }
    const paintLabels = (highlight: boolean) => {
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = t.font.replace(/([0-9.]+)pr\b/g, '$1px');
      for (const item of this.items) {
        c.globalAlpha = alpha * (item.disabled ? 0.45 : 1);
        c.fillStyle = highlight ? t.accent : item === hot && !item.disabled ? t.text : t.muted;
        drawText(c, item.label, item.x + item.w / 2, cy, Math.max(1, item.w - 8));
      }
      c.globalAlpha = alpha;
    };
    paintLabels(false);
    if (selected && end > x) {
      box(x, cy - row / 2, end - x, row, arc);
      c.fillStyle = t.soft;
      c.fill();
      if (expanded) {
        c.globalAlpha = alpha * expanded;
        c.fillStyle = t.surface;
        c.fill();
        c.strokeStyle = t.border;
        c.stroke();
        c.globalAlpha = alpha;
      }
      c.clip();
      paintLabels(true);
    }
    c.restore();
    return { items: this.items, expanded, moving: tracks.moving };
  }
}

/** Controlled navigation with one focus stop and fixed, variable-width targets. */

export const NavigationBarLayer = /* @__PURE__ */ component<NavigationBarProps>(
  'layer',
  (scope) => {
    const base = useInteractive(scope);
    const previousKey = base.key.bind(base);
    const ui = behavior(base, {
      painter: new NavigationBarPainter(),
      pointer: undefined as Pointer | undefined,
      activate(x: number, y: number) {
        const item = this.painter.hit(x, y);
        if (item && !item.disabled && !this.props.disabled) this.props.onChange(item.value);
      },
      key(e: KeyboardEvent) {
        const choices = this.props.options.map(option).filter((item) => !item.disabled);
        if (!choices.length || this.props.disabled) return;
        const i = choices.findIndex((item) => item.value === this.props.value);
        const n = choices.length;
        let target = i;
        if (e.key === 'ArrowLeft') target = i <= 0 ? n - 1 : i - 1;
        else if (e.key === 'ArrowRight') target = (i + 1) % n;
        else if (e.key === 'Home') target = 0;
        else if (e.key === 'End') target = n - 1;
        else if (e.key !== 'Enter' && e.key !== ' ') return previousKey(e);
        e.preventDefault();
        if (target >= 0) this.props.onChange(choices[target].value);
      },
    });
    scope.onMount(() => {
      ui.addEventListener('mousemove', ({ x, y }) => {
        const before = ui.pointer && ui.painter.hit(ui.pointer.x, ui.pointer.y);
        ui.pointer = { x, y };
        if (before !== ui.painter.hit(x, y)) ui.invalidate();
      });
      ui.addEventListener('out', () => {
        ui.pointer = undefined;
      });
    });
    return ({ ctx: c }: Brush) => {
      const { width, height } = ui.config;
      c.save();
      c.scale(ui.PR, ui.PR);
      const result = ui.painter.paint(c, width, height, ui.props, ui.pointer);
      if (ui.focused && !ui.props.disabled) {
        const active = result.items.find((item) => item.value === ui.props.value);
        if (active) {
          c.strokeStyle = theme(ui.props).accent;
          c.lineWidth = 1.5;
          c.beginPath();
          c.roundRect(active.x + 1, active.y + 2, Math.max(0, active.w - 2), Math.max(0, active.h - 4), 18);
          c.stroke();
        }
      }
      c.restore();
      if (result.moving) ui.advance();
    };
  },
  { focusable: true, width: 360, height: 56 }
);
export type NavigationBar = Interactive<NavigationBarProps>;
export const NavigationBar = NavigationBarLayer.surface as LayerSurface<NavigationBar>;
