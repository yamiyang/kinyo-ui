import { drawText } from 'motmot-text';
import { Brush } from 'motmot/core';
import { Styled, theme, Theme } from './theme';
import { Drag } from './drag';
import { Interactive } from './focus';
import { NumericProps, RangeControl } from './values';

const pi = Math.PI,
  tau = 2 * pi;
const clamp = (n: number) => Math.min(1, Math.max(0, n));
type Context = CanvasRenderingContext2D;
type Paint = (c: Context, w: number, h: number, t: Theme) => void;

// Keep gradients, strokes and pointer coordinates in logical pixels.
function draw(control: Interactive<Styled>, paint: Paint) {
  return (b: Brush) => {
    const { width: w, height: h } = control.config;
    if (w < 24 || h < 16) return;
    const c = b.ctx,
      t = theme(control.props);
    c.save();
    try {
      c.scale(control.PR, control.PR);
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.textBaseline = 'middle';
      c.textAlign = 'center';
      c.font = '600 12px ui-monospace, monospace';
      if (control.props.disabled) c.globalAlpha = 0.44;
      if (control.state.focused) {
        c.strokeStyle = t.accent;
        c.beginPath();
        c.roundRect(1, 1, w - 2, h - 2, 9);
        c.stroke();
      }
      paint(c, w, h, t);
    } finally {
      c.restore();
    }
  };
}

function dot(c: Context, x: number, y: number, r: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fill();
}
function pin(c: Context, x: number, y: number, t: Theme, strength: number) {
  c.save();
  c.shadowColor = t.accent;
  c.shadowBlur = (5 + strength * 7) * c.getTransform().a;
  dot(c, x, y, 8, t.accent);
  c.restore();
  dot(c, x, y, 6, t.surface);
  dot(c, x, y, 3 + strength, t.accent);
}

export interface WaveSliderProps extends NumericProps {
  /** Normalized amplitudes, sampled across the width. */
  samples?: readonly number[];
}
export class WaveSlider extends RangeControl<WaveSliderProps> {
  render(): (b: Brush) => void {
    return draw(this, (c, w, h, t) => {
      const progress = this.position(),
        x = 10 + (w - 20) * progress;
      const strength = this.spring('lift', this.drag.active ? 1 : this.state.hover ? 0.45 : 0, 22);
      const lag = this.spring('trail', this.ratio, 14);
      const count = Math.max(2, Math.round((w - 20) / 4)),
        y = h * 0.42;
      const samples = this.props.samples;
      const grad = c.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, t.hover);
      grad.addColorStop(1, t.accent);
      for (let i = 0; i <= count; i++) {
        const u = i / count,
          px = 10 + (w - 20) * u;
        const envelope = samples?.length
          ? clamp(Math.abs(samples[Math.round(u * (samples.length - 1))]))
          : (0.22 + 0.78 * Math.sin(9 * u + 0.6) ** 2) *
            (0.25 + (0.75 * Math.abs(Math.sin(47 * u) + 0.28 * Math.cos(133 * u))) / 1.28);
        const pulse = Math.exp(-((px - x) ** 2) / 780) * strength;
        const amplitude = 1.6 + h * 0.295 * envelope + 7 * pulse;
        c.lineWidth = 2.65;
        c.strokeStyle = u <= progress ? grad : t.border;
        c.beginPath();
        c.moveTo(px, y - amplitude);
        c.lineTo(px, y + amplitude);
        c.stroke();
      }
      c.lineWidth = 1.4;
      c.strokeStyle = t.accent;
      c.beginPath();
      c.moveTo(x, 5);
      c.lineTo(x, h - 21);
      c.stroke();
      pin(c, x, y, t, strength);
      c.fillStyle = t.text;
      drawText(c, Math.round(progress * 100) + '%', Math.max(25, Math.min(w - 25, x)), h - 11);
      if (Math.abs(lag - progress) > 0.001) {
        c.globalAlpha *= 0.18;
        dot(c, 10 + (w - 20) * lag, y, 6, t.accent);
      }
    });
  }
}

const start = pi * 0.75,
  sweep = pi * 1.5;
export class OrbitDial extends RangeControl {
  activate(x: number, y = this.config.height / 2) {
    const dx = x - this.config.width / 2,
      dy = y - this.config.height * 0.53;
    if (Math.hypot(dx, dy) < 4) return;
    const angle = Math.atan2(dy, dx);
    const fraction = clamp(((angle < pi / 2 ? angle + tau : angle) - start) / sweep);
    this.choose(this.min + fraction * (this.max - this.min));
  }
  render(): (b: Brush) => void {
    return draw(this, (c, w, h, t) => {
      const value = this.position(),
        angle = start + sweep * value;
      const r = Math.min(w, h) * 0.357;
      c.translate(w / 2, h * 0.53);
      c.lineWidth = 1.5;
      for (let i = 0; i <= 48; i++) {
        const a = start + (sweep * i) / 48,
          length = r * (i % 6 ? 1.23 : 1.33);
        c.strokeStyle = i / 48 <= value ? t.accent : t.border;
        c.beginPath();
        c.moveTo(Math.cos(a) * r * 1.14, Math.sin(a) * r * 1.14);
        c.lineTo(Math.cos(a) * length, Math.sin(a) * length);
        c.stroke();
      }
      c.lineWidth = r * 0.14;
      for (const [to, color] of [
        [start + sweep, t.soft],
        [angle, t.accent],
      ] as const) {
        c.strokeStyle = color;
        c.beginPath();
        c.arc(0, 0, r, start, to);
        c.stroke();
      }
      pin(
        c,
        r * Math.cos(angle),
        r * Math.sin(angle),
        t,
        this.spring('lift', this.state.hover || this.drag.active ? 1 : 0)
      );
      c.fillStyle = t.text;
      c.font = '650 ' + r * 0.6 + 'px system-ui';
      const reading = this.min + Math.round((value * (this.max - this.min)) / this.step) * this.step;
      drawText(c, String(+Math.min(reading, this.max).toPrecision(6)), 0, 0, r * 1.38);
      c.font = '500 10px monospace';
      c.fillStyle = t.muted;
      drawText(c, String(this.min), -r * 0.69, r * 1.1, r * 0.75);
      drawText(c, String(this.max), r * 0.69, r * 1.1, r * 0.75);
    });
  }
}

export interface FieldPadProps extends Styled {
  /** Unit coordinates, origin at the top left. */
  value: { x: number; y: number };
  onChange: (point: { x: number; y: number }) => void;
}
export class FieldPad extends Interactive<FieldPadProps> {
  cursor = 'crosshair';
  private drag = new Drag(this);
  created() {
    super.created();
    this.drag.mount();
  }
  destroyed() {
    this.drag.destroy();
    super.destroyed();
  }
  press(x: number, y: number) {
    this.drag.start(x, y);
  }
  activate(x: number, y: number) {
    this.choose(
      (x - 12) / Math.max(1, this.config.width - 24),
      (y - 12) / Math.max(1, this.config.height - 24)
    );
  }
  private choose(x: number, y: number) {
    x = +clamp(x).toFixed(3);
    y = +clamp(y).toFixed(3);
    if (x !== this.props.value.x || y !== this.props.value.y) this.props.onChange({ x, y });
  }
  key(e: KeyboardEvent) {
    const { x, y } = this.props.value;
    const step = e.shiftKey ? 0.1 : 0.01;
    const keys: Record<string, [number, number]> = {
      ArrowUp: [x, y - step],
      ArrowDown: [x, y + step],
      ArrowLeft: [x - step, y],
      ArrowRight: [x + step, y],
      Home: [0, 0],
      End: [1, 1],
    };
    if (Object.prototype.hasOwnProperty.call(keys, e.key)) {
      e.preventDefault();
      this.choose(...keys[e.key]);
    } else super.key(e);
  }
  render(): (b: Brush) => void {
    return draw(this, (c, w, h, t) => {
      const { x, y } = this.props.value;
      const px = 12 + (w - 24) * this.spring('x', clamp(x), 26, this.drag.active);
      const py = 12 + (h - 24) * this.spring('y', clamp(y), 26, this.drag.active);
      const lift = this.spring('lift', this.drag.active ? 1 : this.state.hover ? 0.45 : 0, 18);
      const lagX = 12 + (w - 24) * this.spring('trailX', clamp(x), 16);
      const lagY = 12 + (h - 24) * this.spring('trailY', clamp(y), 16);
      const fx = 0.6 * px + 0.4 * lagX,
        fy = 0.6 * py + 0.4 * lagY;
      c.beginPath();
      c.roundRect(3, 3, w - 6, h - 6, 10);
      c.clip();
      c.fillStyle = t.soft;
      c.fillRect(0, 0, w, h);
      c.save();
      c.strokeStyle = t.accent;
      c.globalAlpha *= 0.42;
      c.lineWidth = 0.9;
      c.beginPath();
      for (const vertical of [true, false]) {
        for (let u = -18; u < (vertical ? w : h) + 18; u += 10) {
          for (let v = -20; v < (vertical ? h : w) + 24; v += 4) {
            const a = vertical ? u : v,
              b = vertical ? v : u;
            const dx = a - fx,
              dy = b - fy;
            const force = (1.25 + 0.55 * lift) * Math.exp(-(dx * dx + dy * dy) / 1500);
            const xx = a + dx * force,
              yy = b + dy * force;
            if (v === -20) c.moveTo(xx, yy);
            else c.lineTo(xx, yy);
          }
        }
      }
      c.stroke();
      c.restore();
      pin(c, px, py, t, lift);
      const labelX = px > w / 2 ? 10 : w - 99;
      c.fillStyle = t.surface;
      c.beginPath();
      c.roundRect(labelX, h - 31, 89, 21, 6);
      c.fill();
      c.fillStyle = t.text;
      drawText(c, clamp(x).toFixed(2) + '  ' + clamp(y).toFixed(2), labelX + 44, h - 20);
    });
  }
}

export class LiquidGauge extends RangeControl {
  activate(_x: number, y = this.config.height / 2) {
    const { width: w, height: h } = this.config;
    const size = 0.84 * Math.min(w, h);
    this.choose(this.min + (0.5 + (h / 2 - y) / size) * (this.max - this.min));
  }
  render(): (b: Brush) => void {
    return draw(this, (c, w, h, t) => {
      const progress = this.position();
      const lag = this.spring('water', this.ratio, 11);
      const energy = this.spring('energy', this.drag.active ? 1 : 0, 12);
      const r = 0.42 * Math.min(w, h),
        level = r * (1 - 2 * progress);
      const phase = lag * 14 + energy * 3,
        swell = Math.min(1, Math.abs(lag - progress) * 5 + energy);
      const amplitude = Math.min(r * (0.085 + 0.14 * swell), r - Math.abs(level));
      c.translate(w / 2, h / 2);
      dot(c, 0, 0, r, t.soft);
      c.strokeStyle = t.accent;
      c.lineWidth = 1.4;
      c.beginPath();
      c.arc(0, 0, r + 3, 0, tau);
      c.stroke();
      c.beginPath();
      c.arc(0, 0, r, 0, tau);
      c.clip();
      c.font = '700 ' + r * 0.53 + 'px system-ui';
      const label = Math.round(progress * 100) + '%';
      c.fillStyle = t.text;
      drawText(c, label, 0, 0);
      for (const back of [true, false]) {
        c.beginPath();
        c.moveTo(-r, r);
        for (let x = -r; x <= r + 1; x++) {
          const a = (x / r) * (back ? 4 : 3) + phase * (back ? -1 : 1);
          c.lineTo(
            x,
            level + amplitude * (Math.sin(a) + 0.25 * Math.sin(2 * a)) - (back ? amplitude * 0.6 : 0)
          );
        }
        c.lineTo(r, r);
        c.closePath();
        c.save();
        c.clip();
        if (back) c.globalAlpha *= 0.35;
        const grad = c.createLinearGradient(0, level, 0, r + 1);
        grad.addColorStop(0, t.accent);
        grad.addColorStop(1, t.hover);
        c.fillStyle = grad;
        c.fill();
        if (!back) {
          c.fillStyle = '#fff';
          drawText(c, label, 0, 0);
          c.globalAlpha *= 0.4;
          for (let i = 0; i < 9; i++) {
            dot(
              c,
              Math.sin(i * 17 + phase * 0.09) * r * 0.83,
              r * (1 - ((i * 0.67 + lag * 0.72) % 1) * 1.8),
              1 + (i % 3) * 0.65,
              '#fff'
            );
          }
        }
        c.restore();
      }
    });
  }
}

export class SpectrumPicker extends RangeControl {
  get max() {
    return Math.max(this.min, this.props.max ?? 360);
  }
  render(): (b: Brush) => void {
    return draw(this, (c, w, h, t) => {
      const progress = this.position(),
        px = 10 + progress * (w - 20);
      const lift = this.spring('lift', this.drag.active ? 1 : this.state.hover ? 0.5 : 0);
      const center = 10 + this.spring('ridge', this.ratio, 19) * (w - 20);
      const bars = Math.max(1, Math.round((w - 20) / 5));
      const hue = (u: number) => 'hsl(' + (this.min + (this.max - this.min) * u) + ', 84%, 56%)';
      c.lineWidth = 3.4;
      for (let i = 0; i <= bars; i++) {
        const x = 10 + ((w - 20) * i) / bars;
        const a = Math.exp(-((x - center) ** 2) / 740);
        c.strokeStyle = hue(i / bars);
        c.beginPath();
        c.moveTo(x, h * 0.69);
        c.lineTo(x, h * (0.39 - a * (0.23 + 0.075 * lift)));
        c.stroke();
      }
      dot(c, px, h * 0.39, 10, t.surface);
      dot(c, px, h * 0.39, 7, hue(progress));
      c.fillStyle = t.text;
      drawText(
        c,
        Math.round(this.min + progress * (this.max - this.min)) + '°',
        Math.max(23, Math.min(w - 23, px)),
        h - 11
      );
    });
  }
}
