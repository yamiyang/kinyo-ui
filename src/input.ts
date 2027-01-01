import { component, type LayerScope, type LayerSurface } from 'motmot/runtime';

import { behavior } from './behavior';
import { useInteractive, type Interactive } from './focus';
import { measureEditor, editorStyle } from './native/style';
import { layoutText, brushMeasure, brushLabel } from 'motmot-text';
import { Brush } from 'motmot/core';
import { bounds } from './focus';
import { webField } from './popup';
import { Styled, theme } from './theme';

export interface InputProps extends Styled {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  insets?: { left: number; right: number; top: number; bottom: number };
  maxLength?: number;
  password?: boolean;
  readOnly?: boolean;
  error?: boolean;
  onSubmit?: (value: string) => void;
  /** Defaults to true on Input and false on Textarea. Shift+Enter always inserts a line in Textarea. */
  submitOnEnter?: boolean;
  /** Runs for non-IME keys before the control handles them. preventDefault() cancels its action. */
  onKeyDown?: (event: KeyboardEvent) => void;
  onCompositionStart?: (event: CompositionEvent) => void;
  onCompositionEnd?: (event: CompositionEvent) => void;
  label?: string;
}
const lineHeight = 21;
const defaults = { left: 13, right: 13, top: 9, bottom: 9 };

export function useInput<P extends InputProps>(scope: LayerScope<P>) {
  const base = useInteractive(scope);
  const previousFocusChanged = base.focusChanged.bind(base);
  const ui = behavior(base, {
    multiline: false,
    cursor: 'text',
    editor: undefined as HTMLTextAreaElement | undefined,
    blink: undefined as number | undefined,
    lit: true,
    showCaret() {
      if (!this.editor) return;
      this.lit = true;
      window.clearInterval(this.blink);
      this.blink = window.setInterval(() => {
        this.lit = !this.lit;
        this.invalidate();
      }, 530);
    },
    composing: false,
    shift: 0,
    top: 0,
    verticalX: undefined as number | undefined,
    preferredRow: undefined as number | undefined,
    drag: undefined as AbortController | undefined,
    session: undefined as AbortController | undefined,
    /** Also unregister handlers from a detached editor if application code retained it. */
    get editorSignal() {
      return this.session?.signal;
    },
    /** Focus and select a UTF-16 range. With no arguments, select all. */
    select(start = 0, end?: number) {
      if (this.disposed || !this.interactive) return;
      this.focus();
      const editor = this.editor;
      if (!editor || this.composing) return;
      this.preferredRow = this.verticalX = undefined;
      editor.setSelectionRange(Math.max(0, start), Math.max(0, end ?? editor.value.length));
      this.showCaret();
      this.invalidate();
    },
    replaceText(text: string) {
      const { disabled, password, readOnly, maxLength, onChange } = this.props;
      if (this.disposed || disabled || password || readOnly || this.composing) return false;
      const value = this.multiline ? text.replace(/\r\n?/g, '\n') : text.replace(/[\r\n]/g, '');
      onChange(maxLength === undefined ? value : value.slice(0, maxLength));
      return true;
    },
    syncEditor(editor: HTMLTextAreaElement) {
      const { readOnly, label, placeholder, maxLength, value } = this.props;
      const name = label ?? placeholder ?? 'Input';
      if (editor.getAttribute('aria-label') !== name) editor.setAttribute('aria-label', name);
      if (editor.readOnly !== !!readOnly) editor.readOnly = !!readOnly;
      if (editor.maxLength !== (maxLength ?? -1)) {
        if (maxLength === undefined) editor.removeAttribute('maxlength');
        else editor.maxLength = maxLength;
      }
      // Reassigning even an unchanged value can cancel an active IME conversion.
      if (!this.composing && editor.value !== value) {
        editor.value = value;
        this.preferredRow = this.verticalX = undefined;
      }
    },
    get insets() {
      return this.props.insets ?? defaults;
    },
    layout(value: string) {
      return layoutText(value, {
        measure: brushMeasure(this.brush, this.PR, theme(this.props).font),
        lineHeight,
        width: Math.max(1, this.config.width - this.insets.left - this.insets.right),
        wrap: this.multiline ? 'word' : 'none',
        mask: this.props.password ? '•' : undefined,
      });
    },
    point(x: number, y: number) {
      const box = this.layout(this.editor?.value ?? this.props.value);
      const top = this.multiline ? y - this.insets.top + this.top * lineHeight : 0;
      this.preferredRow = box.rowAt(top);
      return box.hitTest(x - this.insets.left + this.shift, top);
    },
    press(x: number, y: number) {
      const e = this.editor;
      if (!e) return;
      this.verticalX = undefined;
      const at = this.point(x, y);
      e.setSelectionRange(at, at);
      this.showCaret();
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
    },
    activate() {},
    focusChanged(active: boolean) {
      previousFocusChanged(active);
      if (!active) {
        this.drag?.abort();
        this.session?.abort();
        this.drag = this.session = undefined;
        window.clearInterval(this.blink);
        this.blink = undefined;
        this.editing = false;
        const old = this.editor;
        this.editor = undefined;
        // A late native edit must not affect a new focus session.
        old?.remove();
        this.composing = false;
        this.preferredRow = this.verticalX = undefined;
        this.shift = this.top = 0;
        return;
      }
      const e = (this.editor = document.createElement('textarea'));
      const { signal } = (this.session = new AbortController());
      const current = () => this.editor === e && this.host?.isCurrent(this);
      e.style.cssText =
        'position:fixed;opacity:0;pointer-events:none;width:1px;height:1px;padding:0;border:none;resize:none;font-size:16px;z-index:-1';
      e.tabIndex = -1;
      this.syncEditor(e);
      e.autocomplete = 'off';
      e.spellcheck = false;
      const r = bounds(this);
      e.style.left = r.x + 10 + 'px';
      e.style.top = r.y + 10 + 'px';
      document.body.append(e);
      this.editing = true;
      e.addEventListener(
        'blur',
        () => {
          if (this.host?.active === this) this.host.focus();
        },
        { signal }
      );
      e.addEventListener(
        'compositionstart',
        (ev) => {
          if (!current() || e.readOnly) return;
          this.composing = true;
          this.props.onCompositionStart?.(ev);
        },
        { signal }
      );
      e.addEventListener(
        'compositionend',
        (ev) => {
          if (!current() || !this.composing) return;
          this.composing = false;
          this.invalidate();
          this.props.onCompositionEnd?.(ev);
        },
        { signal }
      );
      // Native wrapping follows the hidden textarea's 1px width, not the painted lines.
      e.wrap = 'off';
      const keyDown = (ev: KeyboardEvent) => {
        // Safari may send the confirming Enter after compositionend with isComposing=false.
        if (!current() || ev.isComposing || this.composing || ev.keyCode === 229) return;
        this.props.onKeyDown?.(ev);
        if (ev.defaultPrevented || !current()) return;
        if (
          this.multiline &&
          !ev.metaKey &&
          !ev.altKey &&
          !ev.ctrlKey &&
          (ev.key === 'ArrowUp' || ev.key === 'ArrowDown')
        ) {
          ev.preventDefault();
          const layout = this.layout(e.value);
          const backwards = e.selectionDirection === 'backward';
          const anchor = backwards ? e.selectionEnd : e.selectionStart;
          const caret = layout.caretAt(backwards ? e.selectionStart : e.selectionEnd, this.preferredRow);
          this.verticalX ??= caret.x;
          const row = caret.row + (ev.key === 'ArrowUp' ? -1 : 1);
          this.preferredRow = row;
          const next =
            row < 0
              ? 0
              : row >= layout.lines.length
              ? e.value.length
              : layout.lines[row].indexAt(this.verticalX);
          const from = ev.shiftKey ? anchor : next;
          e.setSelectionRange(
            Math.min(from, next),
            Math.max(from, next),
            next < from ? 'backward' : 'forward'
          );
          this.showCaret();
          this.invalidate();
          return;
        }
        this.preferredRow = this.verticalX = undefined;
        if (ev.key === 'Tab') {
          this.host?.handle(ev);
          return;
        }
        if (ev.key === 'Escape') {
          ev.preventDefault();
          this.host?.focus();
          this.host?.canvas.focus({ preventScroll: true });
        }
        if (ev.key === 'Enter') {
          const submit = this.props.submitOnEnter ?? !this.multiline;
          if (this.multiline && (!submit || ev.shiftKey)) return;
          ev.preventDefault();
          if (submit && !ev.repeat && !e.readOnly) this.props.onSubmit?.(e.value);
        }
      };
      e.addEventListener('keydown', keyDown, { signal });
      e.addEventListener(
        'input',
        () => {
          if (!current() || e.readOnly) return;
          this.preferredRow = this.verticalX = undefined;
          if (!this.multiline && e.value.includes('\n')) e.value = e.value.replace(/\n/g, '');
          this.showCaret();
          this.invalidate();
          this.props.onChange(e.value);
        },
        { signal }
      );
      const refresh = () => {
        if (!current()) return;
        this.showCaret();
        this.invalidate();
      };
      e.addEventListener('select', refresh, { signal });
      e.addEventListener('keyup', refresh, { signal });
      e.focus({ preventScroll: true });
      if (!current()) return;
      e.setSelectionRange(e.value.length, e.value.length);
      this.showCaret();
    },
  });
  scope.onMount(() => {
    ui.addEventListener('dblclick', () => ui.select());
  });
  const paint = (b: Brush) => {
    const focused = ui.focused;
    const { width: w, height: h } = ui.config,
      t = theme(ui.props);
    const { value, placeholder, disabled, error } = ui.props;
    const editor = ui.editor;
    if (editor) ui.syncEditor(editor);
    const v = editor?.value ?? value;
    const start = editor?.selectionStart ?? 0,
      end = editor?.selectionEnd ?? 0;
    const caret = editor?.selectionDirection === 'backward' ? start : end;
    const box = ui.layout(v);
    const { lines } = box;
    const { row, x: dx } = box.caretAt(caret, ui.preferredRow);
    const { left, right, top, bottom } = ui.insets;
    const contentWidth = Math.max(0, w - left - right);
    ui.shift = Math.max(0, Math.min(dx, Math.max(ui.shift, dx - contentWidth + 3)));
    const visible = ui.multiline ? Math.max(1, Math.floor((h - top - bottom + 4) / lineHeight)) : 1;
    ui.top = Math.max(0, Math.min(row, Math.max(ui.top, row - visible + 1)));
    if (t.appearance === 'web') webField(b, ui, t, error);
    else
      b.circleRect([1, 1, w - 2, h - 2, 8], {
        fillStyle: disabled ? t.soft : t.surface,
        strokeStyle: error ? '#d04635' : focused || ui.hovered ? t.accent : t.border,
        lineWidth: (focused ? 1.7 : 1) * ui.PR,
      });
    const ctx = b.ctx;
    ctx.save();
    ctx.beginPath();
    ctx.rect(
      (left - 2) * ui.PR,
      (top - 5) * ui.PR,
      (contentWidth + 4) * ui.PR,
      Math.max(0, h - top - bottom + 10) * ui.PR
    );
    ctx.clip();
    const ty = (i: number) =>
      ui.multiline ? top + 10 + lines[i].y - lines[ui.top].y : (h + top - bottom) / 2;
    const tx = left - ui.shift;
    if (!v)
      brushLabel(b, ui.PR, placeholder ?? '', [left, ty(0), contentWidth], {
        font: t.font,
        fillStyle: t.muted,
        textBaseline: 'middle',
      });
    for (let i = ui.top; i < Math.min(lines.length, ui.top + visible); i++) {
      const line = lines[i];
      const y = ty(i);
      if (start < end && end > line.start && start < line.end) {
        const x1 = line.xAt(start),
          x2 = line.xAt(end);
        b.rect([tx + x1, y - 9, x2 - x1, 19], { fillStyle: t.accent, globalAlpha: 0.18 });
      }
      brushLabel(b, ui.PR, line.text, [tx, y], {
        font: t.font,
        fillStyle: disabled ? t.muted : t.text,
        textBaseline: 'middle',
      });
    }
    if (focused && editor) {
      const r = bounds(ui);
      editor.style.left = Math.round(r.x + tx + dx) + 'px';
      editor.style.top = Math.round(r.y + ty(row)) + 'px';
      if (start === end && (ui.lit || ui.composing))
        b.rect([tx + dx, ty(row) - 9, 1.5, 18], { fillStyle: t.accent });
    }
    ctx.restore();
  };
  return { ui, paint };
}

export const InputLayer = /* @__PURE__ */ component<InputProps>(
  'layer',
  (scope) => {
    return useInput(scope).paint;
  },
  { focusable: true, measureContent: measureEditor(false), resolveStyle: editorStyle }
);
export type Input = Interactive<InputProps> & {
  select(start?: number, end?: number): void;
  replaceText(text: string): boolean;
};
export const Input = InputLayer.surface as LayerSurface<Input>;

export const TextareaLayer = /* @__PURE__ */ component<InputProps>(
  'layer',
  (scope) => {
    const { ui: base, paint: paintBase } = useInput(scope);
    const ui = behavior(base, { multiline: true });
    return paintBase;
  },
  { focusable: true, measureContent: measureEditor(true), resolveStyle: editorStyle }
);
export type Textarea = Interactive<InputProps> & {
  select(start?: number, end?: number): void;
  replaceText(text: string): boolean;
};
export const Textarea = TextareaLayer.surface as LayerSurface<Textarea>;
