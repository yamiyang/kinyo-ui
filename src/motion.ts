import type { LayerScope } from 'motmot/runtime';
import { behavior } from './behavior';
import { Styled } from './theme';

type Spring = { value: number; speed: number; time: number; target: number };
let preference: MediaQueryList | undefined;

export function canAnimate(props: Styled) {
  return (
    props.motion !== false &&
    !props.disabled &&
    typeof requestAnimationFrame !== 'undefined' &&
    (typeof matchMedia === 'undefined' ||
      !(preference ??= matchMedia('(prefers-reduced-motion: reduce)')).matches)
  );
}

// Reuse the same time integration for retained controls and custom canvas hosts.
export class SpringTracks {
  private tracks = new Map<string, Spring>();
  moving = false;

  /** A critically damped spring. Retargeting preserves both position and velocity. */
  sample(name: string, target: number, rate: number, off: boolean) {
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
      this.moving = true;
    }
    return s.value;
  }
}

export function useMotion<P extends Styled>(scope: LayerScope<P>) {
  const tracks = new SpringTracks();
  let pending = false;
  const invalidate = () => {
    if (!scope.node.disposed) void scope.invalidate();
  };
  function advance() {
    if (pending) return;
    pending = true;
    queueMicrotask(() => {
      pending = false;
      invalidate();
    });
  }
  return behavior(scope.node, {
    get animated() {
      return canAnimate(scope.props);
    },
    invalidate,
    advance,
    spring(name: string, target: number, rate = 25, snap = false) {
      tracks.moving = false;
      const value = tracks.sample(name, target, rate, snap || !canAnimate(scope.props));
      if (tracks.moving) advance();
      return value;
    },
  });
}
