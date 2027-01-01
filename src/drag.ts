import type { RenderNode } from 'motmot/core';
import type { Interactive } from './focus';
import type { Styled } from './theme';

type Target = Interactive<Styled>;
type Pointer = Pick<MouseEvent, 'clientX' | 'clientY'>;

// Map the captured pointer back through the live placement tree, even outside
// the original hit area. Drop the gesture when a parent removes the control.
function local(node: RenderNode, point: Pointer): { x: number; y: number } | undefined {
  const parent = node.renderParent;
  if (!parent) {
    const r = (node.canvas as HTMLCanvasElement).getBoundingClientRect();
    if (!r.width || !r.height) return;
    return {
      x: ((point.clientX - r.left) * node.config.width) / r.width,
      y: ((point.clientY - r.top) * node.config.height) / r.height,
    };
  }
  const place = parent.placedChildren.find((p) => p.child === node);
  const at = place && local(parent, point);
  if (!place || !at) return;
  const x = at.x - place.x,
    y = at.y - place.y,
    c = Math.cos(place.radians),
    s = Math.sin(place.radians);
  return { x: x * c + y * s, y: y * c - x * s };
}

export class Drag {
  private gesture?: AbortController;
  get active() {
    return !!this.gesture;
  }
  constructor(private target: Target, private acceptsTouch?: (x: number, y: number) => boolean) {}
  mount() {
    this.target.host?.canvas.addEventListener('touchstart', this.touch, { passive: false });
  }
  destroy() {
    this.target.host?.canvas.removeEventListener('touchstart', this.touch);
    this.end();
  }
  private touch = (event: TouchEvent) => {
    const t = this.target;
    if (event.defaultPrevented || event.touches.length !== 1 || t.props.disabled || t.disposed) return;
    const finger = event.touches[0];
    const at = local(t, finger);
    if (!at || at.x < 0 || at.y < 0 || at.x >= t.config.width || at.y >= t.config.height) return;
    if (this.acceptsTouch && !this.acceptsTouch(at.x, at.y)) return;
    event.preventDefault();
    t.focus();
    this.start(at.x, at.y, finger.identifier);
  };
  cancel() {
    this.gesture?.abort();
    this.gesture = undefined;
  }
  private end = () => {
    this.cancel();
    if (!this.target.disposed) this.target.invalidate();
  };
  private move = (point: Pointer) => {
    const at = local(this.target, point);
    if (!at || this.target.props.disabled || this.target.disposed) return this.end();
    this.target.activate(at.x, at.y);
  };
  start(x: number, y: number, id?: number) {
    this.gesture?.abort();
    this.gesture = new AbortController();
    const options = { signal: this.gesture.signal };
    window.addEventListener('blur', this.end, options);
    if (id === undefined) {
      window.addEventListener('mousemove', this.move, options);
      window.addEventListener(
        'mouseup',
        () => {
          // A single canvas is the DOM target even when released over another
          // component. Consume the synthetic click following the handled press.
          // Mouse input can overtake a zero-delay timer. Disarm on the
          // next press even if this release never produces a click.
          const canvas = this.target.host?.canvas;
          const release = new AbortController();
          const capture = { capture: true, signal: release.signal };
          const disarm = () => release.abort();
          window.addEventListener('mousedown', disarm, capture);
          window.addEventListener(
            'click',
            (event) => {
              if (event.target !== canvas || !event.detail) return;
              disarm();
              event.stopImmediatePropagation();
            },
            capture
          );
          setTimeout(disarm, 0);
          this.end();
        },
        options
      );
    } else {
      const finger = (e: TouchEvent) => Array.from(e.changedTouches).find((p) => p.identifier === id);
      window.addEventListener(
        'touchmove',
        (e) => {
          const p = finger(e);
          if (p) this.move(p);
        },
        options
      );
      const finish = (e: TouchEvent) => {
        if (finger(e)) this.end();
      };
      window.addEventListener('touchend', finish, options);
      window.addEventListener('touchcancel', finish, options);
    }
    this.target.invalidate();
    this.target.activate(x, y);
  }
}
