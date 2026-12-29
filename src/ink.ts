// Interactive geometry is drawn in control-local units. Keep paths, gradients
// and clipping inside the same backing store as the text and hit target.
export function ink(
  ctx: CanvasRenderingContext2D,
  ratio: number,
  paint: (ctx: CanvasRenderingContext2D) => void
) {
  ctx.save();
  try {
    ctx.scale(ratio, ratio);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    paint(ctx);
  } finally {
    ctx.restore();
  }
}

export type Point = { x: number; y: number };

// A localized ridge follows the cursor. The text itself stays pixel-aligned.
export function ridge(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  x: number,
  strength: number,
  color: string,
  kick = 0
) {
  c.beginPath();
  c.roundRect(1, 1, w - 2, h - 2, 8);
  c.clip();
  const y = h - 2;
  const peak = (4 + 4 * kick) * strength;
  c.fillStyle = color;
  const path = (spread: number, height: number) => {
    c.beginPath();
    c.moveTo(x - spread, y);
    c.bezierCurveTo(x - 10, y, x - 10, y - height, x, y - height);
    c.bezierCurveTo(x + 10, y - height, x + 10, y, x + spread, y);
    c.lineTo(x + spread, h);
    c.lineTo(x - spread, h);
    c.fill();
  };
  c.globalAlpha = 0.18 * strength;
  path(62, peak + 5);
  c.globalAlpha = 0.9 * strength;
  path(42, peak);
  c.globalAlpha = strength;
  c.beginPath();
  c.arc(x, y - peak, 2, 0, 2 * Math.PI);
  c.fill();
}

// Displace a dot lattice with the pointer and an expanding pressure wave.
export function dotField(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  at: Point,
  heat: number,
  origin: Point,
  phase: number,
  color: string
) {
  const radius = phase * Math.hypot(w, h);
  c.fillStyle = color;
  for (let y = 4; y < h; y += 6) {
    for (let x = 4; x < w; x += 6) {
      const dx = x - at.x,
        dy = y - at.y,
        d = Math.hypot(dx, dy);
      const sx = x - origin.x,
        sy = y - origin.y,
        s = Math.hypot(sx, sy);
      const field = heat * Math.exp((-d * d) / 1100);
      const wave = (1 - phase) * Math.exp(-((s - radius) ** 2) / 150);
      const offset = (field * 8) / (d + 1),
        pulse = (wave * 12) / (s + 1);
      const power = Math.min(1, field + wave);
      if (power < 0.03) continue;
      c.globalAlpha = 0.64 * power;
      c.beginPath();
      c.arc(x + dx * offset + sx * pulse, y + dy * offset + sy * pulse, 0.5 + power * 0.98, 0, Math.PI * 2);
      c.fill();
    }
  }
}

// The two fixed ends of the track stay put. A travelling wave trails a dragged thumb.
export function stringTrack(
  c: CanvasRenderingContext2D,
  w: number,
  y: number,
  x: number,
  focus: number,
  bend: number,
  wake: number,
  accent: string,
  border: string
) {
  const amp = Math.min(9, y * 0.48);
  function height(i: number) {
    const d = i - focus;
    const envelope = Math.min(1, i / 16, (w - i) / 16);
    const wave = Math.exp(-Math.abs(i - x) / 54) * Math.sin((i - x) * 0.19) * wake;
    return y - amp * envelope * (bend * Math.exp((-d * d) / 560) + wave * 0.9);
  }
  c.translate(10, 0);
  c.lineWidth = 6 - 2.4 * Math.min(1, Math.abs(bend) + Math.abs(wake));
  const segment = (from: number, to: number, color: string) => {
    if (to <= from) return;
    c.strokeStyle = color;
    c.beginPath();
    c.moveTo(from, height(from));
    for (let i = from + 2; i < to; i += 2) c.lineTo(i, height(i));
    c.lineTo(to, height(to));
    c.stroke();
  };
  segment(0, x, accent);
  segment(x, w, border);
  c.fillStyle = accent;
  for (let i = 0; i <= w; i += 6) {
    const energy =
      Math.abs(bend) * Math.exp(-((focus - i) ** 2) / 2000) + Math.abs(wake) * Math.exp(-Math.abs(i - x) / 80);
    c.globalAlpha = Math.min(1, energy) * 0.8;
    c.beginPath();
    c.arc(i, 2 * y - height(i) + 4, 1, 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
  return height(x);
}
