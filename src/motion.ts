import { Element } from 'muser';
import { Styled } from './theme';

type Spring = { value: number; speed: number; time: number; target: number };
let preference: MediaQueryList | undefined;

export abstract class MotionElement<P extends Styled> extends Element<P> {
  state = { hover: false, focused: false, revision: 0 };
  private tracks = new Map<string, Spring>();
  private pending = false;

  invalidate() {
    void this.setState({ revision: this.state.revision + 1 });
  }

  // Schedule through Muser once the painter has finished collecting dependencies.
  // A second requestAnimationFrame here would halve the effective frame rate.
  private advance() {
    if (this.pending) return;
    this.pending = true;
    queueMicrotask(() => {
      this.pending = false;
      if (!this.disposed) this.invalidate();
    });
  }

  protected impulse(name: string, from = 0) {
    this.tracks.set(name, { value: from, speed: 0, time: performance.now(), target: from });
    this.invalidate();
  }

  protected get animated() {
    return (
      this.props.motion !== false &&
      !this.props.disabled &&
      typeof requestAnimationFrame !== 'undefined' &&
      (typeof matchMedia === 'undefined' ||
        !(preference ??= matchMedia('(prefers-reduced-motion: reduce)')).matches)
    );
  }

  /** A critically damped spring. Retargeting preserves both position and velocity. */
  protected spring(name: string, target: number, rate = 25, snap = false) {
    void this.state.revision;
    const off = snap || !this.animated;
    const s = this.tracks.get(name);
    if (off || !s || !Number.isFinite(target) || !Number.isFinite(s.value)) {
      this.tracks.set(name, { value: target, speed: 0, target, time: -1 });
      return target;
    }
    if (s.time < 0 && target === s.value) return target;
    const now = performance.now();
    const dt = s.time >= 0 ? Math.max(0, now - s.time) / 1000 : 0;
    const delta = s.value - s.target;
    const c = s.speed + rate * delta;
    const decay = Math.exp(-rate * dt);
    s.value = s.target + (delta + c * dt) * decay;
    s.speed = (s.speed - rate * c * dt) * decay;
    s.target = target;
    if (Math.abs(target - s.value) < 0.0005 && Math.abs(s.speed) < 0.01) {
      s.value = target;
      s.speed = 0;
      s.time = -1;
    } else {
      s.time = now;
      this.advance();
    }
    return s.value;
  }
}
