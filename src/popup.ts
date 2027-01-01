import type { Brush, RenderNode } from 'motmot/core';
import { bounds, type Interactive } from './focus';
import type { Styled, Theme } from './theme';

// Reserve the halo inside the retained surface at all times. Focus changes
// only the paint, so text, hit targets and the popup anchor stay in place.
export function webField(b: Brush, owner: Interactive<Styled>, t: Theme, error = false) {
  const { width: w, height: h } = owner.config;
  const enabled = !owner.props.disabled;
  const focused = enabled && owner.focused;
  const radius = Math.min(10, w / 2, h / 2);
  const inset = Math.min(2.5, radius / 2);
  const frame = [inset, inset, w - 2 * inset, h - 2 * inset, radius - inset];
  const danger = '#d04635';
  if (focused)
    b.circleRect([0, 0, w, h, radius], { fillStyle: error ? danger : t.accent, globalAlpha: 0.2 });
  b.circleRect(frame, {
    fillStyle: enabled ? t.surface : t.soft,
    strokeStyle: error ? danger : enabled && (focused || owner.hovered) ? t.muted : t.border,
    lineWidth: owner.PR,
  });
  if (focused && !error)
    b.circleRect(frame, { strokeStyle: t.accent, lineWidth: owner.PR, globalAlpha: 0.3 });
}

export interface Popup {
  appearance?: Theme['appearance'];
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, visible: number, above: boolean) => void;
  reveal?: { enabled: () => boolean; from: number; onHidden: () => void };
  move?: (x: number, y: number) => void;
  pick: (x: number, y: number) => void;
  wheel?: (delta: number) => void;
  close: () => void;
  center?: boolean;
}

const popups = new WeakMap<HTMLCanvasElement, Set<Popup>>();
/** Dismiss a live menu before its surrounding dialog handles Escape. */
export function dismissPopup(canvas: HTMLCanvasElement) {
  const stack = popups.get(canvas);
  if (!stack?.size) return false;
  const top = Array.from(stack).pop()!;
  top.close();
  return true;
}

// A second 2D surface lets a popup extend past a component's clipping boundary.
export function showPopup(owner: RenderNode, spec: Popup) {
  const r = bounds(owner);
  const canvas = document.createElement('canvas');
  const ratio = window.devicePixelRatio || 1;
  const w = spec.width,
    h = spec.height;
  const scale = Math.min(1, (innerWidth - 16) / w, (innerHeight - 16) / h);
  const width = w * scale,
    height = h * scale;
  const surfaceWidth = spec.center ? innerWidth : width,
    surfaceHeight = spec.center ? innerHeight : height;
  canvas.width = Math.round(surfaceWidth * ratio);
  canvas.height = Math.round(surfaceHeight * ratio);
  const left = spec.center ? (innerWidth - width) / 2 : Math.max(8, Math.min(r.x, innerWidth - width - 8));
  const below = r.y + r.height + 5;
  const above = !spec.center && below + height >= innerHeight - 8;
  const top = spec.center
    ? (innerHeight - height) / 2
    : Math.max(8, Math.min(above ? r.y - height - 5 : below, innerHeight - height - 8));
  canvas.style.cssText = `position:fixed;z-index:2147483646;left:${spec.center ? 0 : left}px;top:${
    spec.center ? 0 : top
  }px;width:${surfaceWidth}px;height:${surfaceHeight}px;cursor:pointer;touch-action:none;`;
  // Filter the painted silhouette without padding the canvas or moving its rows.
  const elevated = !spec.center && spec.appearance === 'web';
  if (elevated)
    canvas.style.filter =
      'drop-shadow(0 2px 3px rgba(16,24,40,0.07)) drop-shadow(0 8px 12px rgba(16,24,40,0.10))';
  const ctx = canvas.getContext('2d')!;
  document.body.append(canvas);
  // Keep rows at their final coordinates. Only the visible area changes.
  const reveal = spec.reveal;
  let phase = reveal?.enabled() ? reveal.from : 1;
  let closing = false;
  let frame: number | undefined;
  let previous = performance.now();
  function paint() {
    if (!canvas.isConnected) return;
    const fraction = phase * phase * (3 - 2 * phase);
    const hidden = (1 - fraction) * height;
    const edge = elevated ? '-40px' : '0';
    canvas.style.clipPath = hidden
      ? above
        ? `inset(${hidden}px ${edge} ${edge})`
        : `inset(${edge} ${edge} ${hidden}px)`
      : '';
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, surfaceWidth, surfaceHeight);
    ctx.save();
    if (spec.center) {
      ctx.fillStyle = 'rgba(16,19,25,0.32)';
      ctx.fillRect(0, 0, surfaceWidth, surfaceHeight);
      ctx.translate(left, top);
    }
    ctx.scale(scale, scale);
    spec.draw(ctx, h * fraction, above);
    ctx.restore();
  }
  const listeners = new AbortController();
  const stack = popups.get(r.canvas) ?? new Set<Popup>();
  popups.set(r.canvas, stack);
  stack.add(spec);
  listeners.signal.addEventListener('abort', () => stack.delete(spec), { once: true });
  const capture = { capture: true, signal: listeners.signal };
  const outside = (event: PointerEvent) => {
    if (event.target === canvas) return;
    // Let the opener handle its own toggle on click.
    if (
      !spec.center &&
      event.target === r.canvas &&
      event.clientX >= r.x &&
      event.clientX < r.x + r.width &&
      event.clientY >= r.y &&
      event.clientY < r.y + r.height
    )
      return;
    spec.close();
  };
  window.addEventListener('pointerdown', outside, capture);
  window.addEventListener('resize', spec.close, capture);
  window.addEventListener('scroll', spec.close, capture);
  window.addEventListener('blur', spec.close, capture);
  canvas.onmousedown = (e) => e.preventDefault();
  const local = (e: MouseEvent) =>
    [
      (e.offsetX - (spec.center ? left : 0)) / scale,
      (e.offsetY - (spec.center ? top : 0)) / scale,
    ] as const;
  canvas.onmousemove = (e) => {
    if (spec.move) {
      spec.move(...local(e));
      paint();
    }
  };
  canvas.onclick = (e) => {
    const [x, y] = local(e);
    if (x < 0 || x >= w || y < 0 || y >= h) return spec.close();
    spec.pick(x, y);
    paint();
  };
  canvas.onwheel = (e) => {
    e.preventDefault();
    spec.wheel?.(e.deltaY);
    paint();
  };
  let from = 0;
  canvas.ontouchstart = (e) => {
    from = e.touches[0].clientY;
  };
  canvas.ontouchmove = (e) => {
    const y = e.touches[0].clientY;
    if (Math.abs(from - y) > 18) {
      spec.wheel?.(from - y);
      from = y;
      paint();
    }
  };
  function remove() {
    listeners.abort();
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
    canvas.remove();
  }
  // Complete a close even if the parent stops painting (route changes, scrolling).
  function tick() {
    frame = undefined;
    const now = performance.now();
    const delta = Math.max(0, now - previous);
    previous = now;
    phase = reveal?.enabled()
      ? Math.max(0, Math.min(1, phase + delta / (closing ? -135 : 180)))
      : closing
      ? 0
      : 1;
    if (closing && phase === 0) {
      remove();
      reveal?.onHidden();
      return;
    }
    paint();
    if (closing || phase < 1) frame = requestAnimationFrame(tick);
  }
  paint();
  if (phase < 1) frame = requestAnimationFrame(tick);
  return {
    paint,
    remove,
    get phase() {
      return phase;
    },
    hide() {
      listeners.abort();
      canvas.style.pointerEvents = 'none';
      closing = true;
      previous = performance.now();
      if (frame !== undefined) cancelAnimationFrame(frame);
      tick();
    },
  };
}

export function panel(c: CanvasRenderingContext2D, w: number, h: number, bg: string, border: string) {
  c.fillStyle = bg;
  c.strokeStyle = border;
  c.beginPath();
  c.roundRect(1, 1, w - 2, h - 2, 10);
  c.fill();
  c.stroke();
  c.textBaseline = 'middle';
  c.font = '14px system-ui, sans-serif';
}
