import type { LayerScope } from 'motmot/runtime';
import { behavior } from './behavior';
import { RenderNode, pickAt } from 'motmot/core';
import { useMotion } from './motion';
import { Styled } from './theme';

export function bounds(node: RenderNode) {
  let x = 0,
    y = 0,
    current = node;
  while (current.renderParent) {
    const parent: RenderNode = current.renderParent;
    const place = parent.placedChildren.find((p) => p.child === current);
    if (place) {
      x += place.x;
      y += place.y;
    }
    current = parent;
  }
  const canvas = current.canvas as HTMLCanvasElement;
  const box = canvas.getBoundingClientRect();
  const sx = box.width / current.config.width,
    sy = box.height / current.config.height;
  return {
    x: box.left + x * sx,
    y: box.top + y * sy,
    width: node.config.width * sx,
    height: node.config.height * sy,
    canvas,
  };
}
const hosts = new WeakMap<HTMLCanvasElement, FocusHost>();
type Traverse = (reverse: boolean, active?: Interactive<Styled>) => boolean;
const traversal = new WeakMap<HTMLCanvasElement, Traverse>();
/** A virtualized application can reveal a logical tab stop before it has a placement. */
export function bindFocusTraversal(canvas: HTMLCanvasElement, move: Traverse) {
  traversal.set(canvas, move);
  // No Interactive has been instantiated yet. Listen in the bubble phase,
  // before any host created while revealing the first offscreen item.
  const enter = (event: KeyboardEvent) => {
    if (event.key === 'Tab' && !event.defaultPrevented && !hosts.has(canvas) && move(event.shiftKey))
      event.preventDefault();
  };
  canvas.addEventListener('keydown', enter);
  return () => {
    if (traversal.get(canvas) === move) traversal.delete(canvas);
    canvas.removeEventListener('keydown', enter);
  };
}
export class FocusHost {
  active?: Interactive<Styled>;
  members = new Set<Interactive<Styled>>();
  constructor(readonly canvas: HTMLCanvasElement, readonly root: RenderNode) {
    if (!canvas.hasAttribute('tabindex')) canvas.tabIndex = 0;
    canvas.addEventListener('keydown', this.handle);
    canvas.addEventListener('blur', this.leave);
    canvas.addEventListener('mousedown', this.clear, true);
    canvas.addEventListener('touchstart', this.touch, { passive: true });
  }
  // Touch compatibility mouse events arrive only after lift. Share one hit
  // test per canvas for press feedback without intercepting scroll or click.
  touch = (event: TouchEvent) => {
    if (event.defaultPrevented || event.touches.length !== 1) return;
    const finger = event.touches[0];
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = ((finger.clientX - rect.left) * this.root.config.width) / rect.width;
    const y = ((finger.clientY - rect.top) * this.root.config.height) / rect.height;
    const target = pickAt(this.root, x, y)?.target;
    if (isInteractive(target) && target.interactive) target.touchPress?.(finger.identifier);
  };
  clear = (event: MouseEvent) => {
    if (this.active) {
      const { x, y, width, height } = bounds(this.active);
      if (
        event.clientX >= x &&
        event.clientX < x + width &&
        event.clientY >= y &&
        event.clientY < y + height
      )
        return;
    }
    this.focus();
  };
  leave = () => {
    if (!this.active?.editing) this.focus();
  };
  focus(next?: Interactive<Styled>) {
    if (this.active === next) return;
    const old = this.active;
    this.active = next;
    old?.focusChanged(false);
    next?.focusChanged(true);
  }
  // Keyed children can remain cached after a layout stops placing them.
  // Only a path through the current frame may receive keyboard actions.
  isCurrent(item: Interactive<Styled>) {
    if (this.active !== item) return false;
    let node: RenderNode = item;
    while (node !== this.root) {
      const parent: RenderNode | undefined = node.renderParent;
      if (!parent || node.disposed || !parent.placedChildren.some((p) => p.child === node)) return false;
      node = parent;
    }
    return !node.disposed && item.interactive;
  }
  handle = (event: KeyboardEvent) => {
    if (this.active && !this.isCurrent(this.active)) this.focus();
    if (event.key === 'Tab') {
      if (event.defaultPrevented) return;
      if (traversal.get(this.canvas)?.(event.shiftKey, this.active)) {
        event.preventDefault();
        return;
      }
      const items: Interactive<Styled>[] = [];
      const walk = (node: RenderNode) => {
        if (isInteractive(node) && node.interactive && !node.disposed) items.push(node);
        for (const p of node.placedChildren) walk(p.child);
      };
      walk(this.root);
      const start = this.active ? items.indexOf(this.active) : event.shiftKey ? items.length : -1;
      const next = items[start + (event.shiftKey ? -1 : 1)];
      this.focus(next);
      if (next) {
        event.preventDefault();
        if (!next.editing) this.canvas.focus({ preventScroll: true });
        next.props.onFocusVisible?.();
      }
    } else if (this.active && this.active.interactive) {
      this.active.key(event);
    }
  };
  remove(item: Interactive<Styled>) {
    if (this.active === item) this.focus();
    this.members.delete(item);
    if (!this.members.size) {
      this.canvas.removeEventListener('keydown', this.handle);
      this.canvas.removeEventListener('blur', this.leave);
      this.canvas.removeEventListener('mousedown', this.clear, true);
      this.canvas.removeEventListener('touchstart', this.touch);
      hosts.delete(this.canvas);
    }
  }
}
/** Drop the edit session when a composed control has lost its placement. */
export function blurDetachedUI(canvas: HTMLCanvasElement) {
  const host = hosts.get(canvas);
  if (!host?.active) return;
  if (!host.isCurrent(host.active)) return host.focus();
  // An ancestor may still be in the viewport although this editor is fully clipped.
  let current: RenderNode = host.active;
  let left = 0,
    top = 0,
    right = current.config.width,
    bottom = current.config.height;
  while (current.renderParent) {
    const parent: RenderNode = current.renderParent;
    const p = parent.placedChildren.find((item) => item.child === current)!;
    if (p.radians) return; // A rectangular clip cannot prove a rotated control invisible.
    left = Math.max(0, left + p.x);
    top = Math.max(0, top + p.y);
    right = Math.min(parent.config.width, right + p.x);
    bottom = Math.min(parent.config.height, bottom + p.y);
    if (right <= left || bottom <= top) return host.focus();
    current = parent;
  }
}
export function blurUI(canvas: HTMLCanvasElement) {
  hosts.get(canvas)?.focus();
}

const members = new WeakSet<RenderNode>();
export type Interactive<P extends Styled> = ReturnType<typeof useInteractive<P>>;
export function isInteractive(node: unknown): node is Interactive<Styled> {
  return node instanceof RenderNode && members.has(node);
}

export function useInteractive<P extends Styled>(scope: LayerScope<P>) {
  const hover = scope.signal(false);
  const focus = scope.signal(false);
  const ui = behavior(useMotion(scope), {
    host: undefined as FocusHost | undefined,
    cursor: 'pointer',
    editing: false,
    get focused() {
      return focus.value;
    },
    get hovered() {
      return hover.value;
    },
    get interactive() {
      return !scope.props.disabled;
    },
    acceptsPointer(_x: number, _y: number) {
      return true;
    },
    focus() {
      if (this.disposed || !this.interactive || !this.host) return;
      if (!this.editing) this.host.canvas.focus({ preventScroll: true });
      this.host.focus(this);
    },
    focusChanged(active: boolean) {
      focus.value = active;
    },
    press(_x: number, _y: number, _event: MouseEvent) {},
    touchPress: undefined as ((id: number) => void) | undefined,
    activate(_x: number, _y: number) {},
    key(e: KeyboardEvent) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this.activate(this.config.width / 2, this.config.height / 2);
      }
      if (e.key === 'Escape') this.host?.focus();
    },
  });
  scope.beforePaint(() => {
    if (ui.host?.active === ui && !ui.interactive) ui.host.focus();
  });
  scope.onCleanup(() => {
    members.delete(ui);
    ui.host?.remove(ui);
  });
  scope.onMount(() => {
    members.add(ui);
    let root: RenderNode = ui;
    while (root.renderParent) root = root.renderParent;
    if (typeof HTMLCanvasElement !== 'undefined' && root.canvas instanceof HTMLCanvasElement) {
      const canvas = root.canvas;
      ui.host = hosts.get(canvas) ?? new FocusHost(canvas, root);
      hosts.set(canvas, ui.host);
      ui.host.members.add(ui);
    }
    ui.addEventListener('in', () => {
      if (!ui.interactive) return;
      ui.changeCursor(ui.cursor);
      hover.value = true;
    });
    ui.addEventListener('out', () => {
      ui.changeCursor('default');
      hover.value = false;
    });
    ui.addEventListener('mousedown', ({ event, x, y }) => {
      if (!ui.acceptsPointer(x, y) || !ui.interactive || (event as MouseEvent).button !== 0) return;
      event.preventDefault();
      ui.focus();
      ui.press(x, y, event as MouseEvent);
    });
    ui.addEventListener('click', ({ event, x, y }) => {
      if (!ui.acceptsPointer(x, y)) return;
      event.stopPropagation();
      if (!ui.interactive) return;
      if (ui.host?.active !== ui) ui.focus();
      ui.activate(x, y);
    });
  });
  return ui;
}

export function focusedUI(canvas: HTMLCanvasElement) {
  return hosts.get(canvas)?.active;
}
