import { ink, ridge } from './ink';
import { Brush } from 'muser';
import { Interactive, bounds } from './focus';
import { Styled, theme } from './theme';

export interface InputProps extends Styled {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  maxLength?: number;
  password?: boolean;
  readOnly?: boolean;
  error?: boolean;
  onSubmit?: (value: string) => void;
  label?: string;
}
type Line = { text: string; start: number };

export class Input extends Interactive<InputProps> {
  protected multiline = false;
  cursor = 'text';
  private editor?: HTMLTextAreaElement;
  private blink?: number;
  private lit = true;
  private composing = false;
  private shift = 0;
  private top = 0;
  private drag?: AbortController;
  private display(text: string) {
    return this.props.password ? '•'.repeat(text.length) : text;
  }
  private width(text: string) {
    return this.brush.measure(this.display(text), { font: theme(this.props).font });
  }
  private lines(value: string): Line[] {
    if (!this.multiline) return [{ start: 0, text: value }];
    const lines: Line[] = [];
    let start = 0,
      text = '';
    for (const char of value) {
      if (char === '\n' || (text && this.width(text + char) > this.config.width - 26)) {
        lines.push({ text, start });
        start += text.length + (char === '\n' ? 1 : 0);
        text = '';
      }
      if (char !== '\n') text += char;
    }
    lines.push({ start, text });
    return lines;
  }
  private point(x: number, y: number) {
    const rows = this.lines(this.editor?.value ?? this.props.value);
    const line = rows[Math.min(rows.length - 1, Math.max(0, Math.floor((y - 9) / 21) + this.top))];
    let previous = 0,
      index = 0;
    for (const ch of line.text) {
      const next = this.width(line.text.slice(0, index + ch.length));
      if (x - 13 + this.shift < (previous + next) / 2) break;
      previous = next;
      index += ch.length;
    }
    return line.start + index;
  }
  created() {
    super.created();
    this.followPointer();
    this.addEventListener('dblclick', () => {
      this.editor?.select();
      this.invalidate();
    });
  }
  press(x: number, y: number) {
    const e = this.editor;
    if (!e) return;
    const at = this.point(x, y);
    e.setSelectionRange(at, at);
    this.drag?.abort();
    const drag = (this.drag = new AbortController());
    window.addEventListener(
      'mousemove',
      (ev) => {
        const r = bounds(this);
        const i = this.point(
          ((ev.clientX - r.x) * this.config.width) / r.width,
          ((ev.clientY - r.y) * this.config.height) / r.height
        );
        e.setSelectionRange(Math.min(at, i), Math.max(at, i), i < at ? 'backward' : 'forward');
        this.invalidate();
      },
      { signal: drag.signal }
    );
    window.addEventListener('mouseup', () => drag.abort(), { signal: drag.signal, once: true });
    this.invalidate();
  }
  activate() {}
  focusChanged(active: boolean) {
    super.focusChanged(active);
    if (!active) {
      this.drag?.abort();
      window.clearInterval(this.blink);
      this.editing = false;
      const old = this.editor;
      this.editor = undefined;
      old?.remove();
      this.composing = false;
      this.shift = this.top = 0;
      return;
    }
    const e = (this.editor = document.createElement('textarea'));
    e.style.cssText =
      'position:fixed;opacity:0;pointer-events:none;width:1px;height:1px;padding:0;border:none;resize:none;font-size:16px;z-index:-1';
    e.setAttribute('aria-label', this.props.label ?? this.props.placeholder ?? 'Input');
    e.tabIndex = -1;
    e.value = this.props.value;
    e.readOnly = !!this.props.readOnly;
    e.autocomplete = 'off';
    e.spellcheck = false;
    if (this.props.maxLength !== undefined) e.maxLength = this.props.maxLength;
    const r = bounds(this);
    e.style.left = r.x + 10 + 'px';
    e.style.top = r.y + 10 + 'px';
    document.body.append(e);
    this.editing = true;
    e.onblur = () => {
      if (this.host?.active === this) this.host.focus();
    };
    e.addEventListener('compositionstart', () => {
      this.composing = true;
    });
    e.addEventListener('compositionend', () => {
      this.composing = false;
      this.invalidate();
    });
    e.onkeydown = (ev) => {
      if (ev.isComposing || this.composing) return;
      if (ev.key === 'Tab') {
        this.host?.handle(ev);
        return;
      }
      if (ev.key === 'Escape') {
        ev.preventDefault();
        this.host?.focus();
        this.host?.canvas.focus({ preventScroll: true });
      }
      if (ev.key === 'Enter' && !this.multiline) {
        ev.preventDefault();
        this.props.onSubmit?.(e.value);
      }
    };
    e.oninput = () => {
      if (!this.multiline && e.value.includes('\n')) e.value = e.value.replace(/\n/g, '');
      this.lit = true;
      this.impulse('type');
      this.props.onChange(e.value);
      this.invalidate();
    };
    e.onselect = e.onkeyup = () => {
      this.lit = true;
      this.invalidate();
    };
    e.focus({ preventScroll: true });
    e.setSelectionRange(e.value.length, e.value.length);
    this.lit = true;
    this.blink = window.setInterval(() => {
      this.lit = !this.lit;
      this.invalidate();
    }, 530);
  }
  render() {
    return (b: Brush) => {
      void this.state.revision;
      const focused = this.state.focused;
      const { width: w, height: h } = this.config,
        t = theme(this.props);
      const { value, placeholder, disabled, error } = this.props;
      const editor = this.editor;
      if (editor) {
        editor.readOnly = !!this.props.readOnly;
        if (!this.composing && editor.value !== value) editor.value = value;
      }
      const v = editor?.value ?? value;
      const start = editor?.selectionStart ?? 0,
        end = editor?.selectionEnd ?? 0;
      const caret = editor?.selectionDirection === 'backward' ? start : end;
      const lines = this.lines(v);
      let row = lines.length - 1;
      while (row > 0 && caret < lines[row].start) row--;
      const dx = this.width(lines[row].text.slice(0, caret - lines[row].start));
      this.shift = Math.max(0, Math.min(dx, Math.max(this.shift, dx - w + 29)));
      const visible = this.multiline ? Math.max(1, Math.floor((h - 14) / 21)) : 1;
      this.top = Math.max(0, Math.min(row, Math.max(this.top, row - visible + 1)));
      const stroke = error ? '#d04635' : focused || this.state.hover ? t.accent : t.border;
      b.circleRect([1, 1, w - 2, h - 2, 8], {
        fillStyle: disabled ? t.soft : t.surface,
        strokeStyle: stroke,
        lineWidth: (focused ? 1.7 : 1) * this.PR,
      });
      const cursor = 13 + dx - this.shift;
      const aim = this.spring('ridge', focused ? cursor : this.pointer?.x ?? w / 2, 35);
      const power = this.spring('power', focused ? 1 : this.state.hover ? 0.75 : 0, 22);
      const kick = 1 - this.spring('type', 1, 17);
      const animated = this.animated;
      if (animated && power) ink(b.ctx, this.PR, (c) => ridge(c, w, h, aim, power, stroke, kick));
      const ctx = b.ctx;
      ctx.save();
      ctx.beginPath();
      ctx.rect(11 * this.PR, 4 * this.PR, (w - 22) * this.PR, (h - 8) * this.PR);
      ctx.clip();
      const ty = (i: number) => (this.multiline ? 19 + (i - this.top) * 21 : h / 2);
      const tx = 13 - this.shift;
      if (!v)
        b.text(placeholder ?? '', [13, ty(0)], { font: t.font, fillStyle: t.muted, textBaseline: 'middle' });
      for (let i = this.top; i < Math.min(lines.length, this.top + visible); i++) {
        const { start: offset, text } = lines[i];
        const y = ty(i);
        if (start < end && end > offset && start <= offset + text.length) {
          const x1 = this.width(text.slice(0, Math.max(start - offset, 0))),
            x2 = this.width(text.slice(0, end - offset));
          if (animated) {
            const left = tx + x1,
              right = tx + x2;
            // A single brush stroke follows the real selection endpoints.
            b.circleRect([left, y - 10, right - left, 21, 4], { fillStyle: t.soft });
            b.line([left, y + 9, right, y + 9], { strokeStyle: t.accent, lineWidth: 1.5 * this.PR });
            b.circle([left, y + 9, 2], { fillStyle: t.accent });
            b.circle([right, y + 9, 2], { fillStyle: t.accent });
          } else b.rect([tx + x1, y - 9, x2 - x1, 19], { fillStyle: t.soft });
        }
        b.text(this.display(text), [tx, y], {
          font: t.font,
          fillStyle: disabled ? t.muted : t.text,
          textBaseline: 'middle',
        });
      }
      if (focused && editor) {
        const r = bounds(this);
        editor.style.left = Math.round(r.x + tx + dx) + 'px';
        editor.style.top = Math.round(r.y + ty(row)) + 'px';
        if (animated && start === end && kick > 0.001) {
          for (let i = 0; i < 7; i++) {
            const a = i * 2.4,
              dist = (1 - kick) * (9 + i);
            b.circle([cursor + Math.cos(a) * dist, ty(row) + 7 + Math.sin(a) * dist, 1 + kick], {
              fillStyle: t.accent,
              globalAlpha: kick * 0.65,
            });
          }
        }
        if (start === end && (this.lit || this.composing))
          b.rect([tx + dx, ty(row) - 9, 1.5, 18], { fillStyle: t.accent });
      }
      ctx.restore();
    };
  }
}
export class Textarea extends Input {
  protected multiline = true;
}
