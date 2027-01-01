import { component, type LayerSurface } from 'motmot/runtime';
import type { RenderNode } from 'motmot/core';
import { behavior } from './behavior';
import { useInteractive, type Interactive } from './focus';
import { Brush, useRenderNode } from 'motmot/core';
import { brushLabel, brushMeasure, drawText } from 'motmot-text';
import { bounds } from './focus';
import { useInput, InputProps } from './input';
import { panel, showPopup } from './popup';
import { Styled, theme } from './theme';

export interface AutoCompleteProps extends InputProps {
  options: readonly string[];
  onSelect?: (value: string) => void;
}

const rowHeight = 35;
const maxRows = 6;

export const AutoCompleteLayer = /* @__PURE__ */ component<AutoCompleteProps>(
  'layer',
  (scope) => {
    const { ui: base, paint: paintBase } = useInput(scope);
    const previousFocusChanged = base.focusChanged.bind(base);
    const ui = behavior(base, {
      popup: undefined as ReturnType<typeof showPopup> | undefined,
      exiting: undefined as ReturnType<typeof showPopup> | undefined,
      matches: [] as readonly string[],
      highlighted: -1,
      first: 0,
      expanded: false,
      previous: undefined as
        | { query: string; options: readonly string[]; limit?: number; width: number }
        | undefined,
      dismiss() {
        this.popup?.remove();
        this.exiting?.remove();
        this.exiting = undefined;
        this.popup = this.previous = undefined;
        this.expanded = false;
        this.matches = [];
        this.highlighted = -1;
        this.first = 0;
      },
      collapse() {
        if (!this.popup || !this.animated) return this.dismiss();
        this.expanded = false;
        this.exiting = this.popup;
        this.popup = this.previous = undefined;
        this.exiting.hide();
      },
      focusChanged(active: boolean) {
        this.dismiss();
        previousFocusChanged(active);
        const e = this.editor;
        if (!e) return;
        const signal = this.editorSignal;
        this.expanded = true;
        e.addEventListener(
          'compositionstart',
          () => {
            if (this.editor === e) this.dismiss();
          },
          { signal }
        );
        const refresh = () => {
          if (this.editor !== e || this.composing) return;
          this.expanded = true;
          this.suggest();
        };
        e.addEventListener('compositionend', refresh, { signal });
        e.addEventListener('input', refresh, { signal });
        // Run before Input's native Enter and Escape handlers, except during IME.
        e.addEventListener(
          'keydown',
          (ev) => {
            if (
              this.editor !== e ||
              this.composing ||
              ev.isComposing ||
              ev.keyCode === 229 ||
              ev.altKey ||
              ev.ctrlKey ||
              ev.metaKey
            )
              return;
            if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') {
              this.expanded = true;
              this.suggest();
              const n = this.matches.length;
              if (!n) return;
              const back = ev.key === 'ArrowUp';
              const at = this.highlighted < 0 && back ? 0 : this.highlighted;
              this.highlighted = (at + n + (back ? -1 : 1)) % n;
              this.first = Math.max(this.highlighted - maxRows + 1, Math.min(this.highlighted, this.first));
              this.popup?.paint();
            } else if (ev.key === 'Enter' && this.popup && this.highlighted >= 0)
              this.choose(this.highlighted);
            else if (ev.key === 'Escape' && this.popup) this.collapse();
            else return;
            ev.preventDefault();
            ev.stopImmediatePropagation();
          },
          { capture: true, signal }
        );
      },
      activate() {
        this.expanded = true;
        this.suggest();
      },
      choose(index: number) {
        const value = this.matches[index];
        const e = this.editor;
        if (!e || value === undefined || this.props.readOnly || !this.interactive) return;
        this.collapse();
        e.value = value;
        e.setSelectionRange(value.length, value.length);
        this.invalidate();
        this.props.onChange(value);
        if (!this.disposed) this.props.onSelect?.(value);
      },
      suggest() {
        if (!this.expanded || this.composing || !this.editor || !this.interactive || this.props.readOnly)
          return this.dismiss();
        const query = this.editor.value.trim().toLocaleLowerCase();
        const { options, maxLength: limit } = this.props;
        const width = Math.max(128, this.config.width);
        const last = this.previous;
        if (
          last &&
          last.query === query &&
          last.width === width &&
          last.limit === limit &&
          (last.options === options ||
            (options.length === last.options.length && options.every((v, i) => v === last.options[i])))
        )
          return;
        const matches = options.filter(
          (s) => (limit === undefined || s.length <= limit) && s.toLocaleLowerCase().includes(query)
        );
        // Reusing the surface avoids flashing an entrance animation on each key.
        const rows = Math.min(matches.length, maxRows);
        const resize = !last || width !== last.width || rows !== Math.min(this.matches.length, maxRows);
        this.matches = matches;
        this.previous = { query, options, width, limit };
        this.highlighted = -1;
        this.first = 0;
        if (!resize) return this.popup?.paint();
        const from = this.popup?.phase ?? this.exiting?.phase ?? 0;
        this.popup?.remove();
        this.exiting?.remove();
        this.popup = this.exiting = undefined;
        if (!rows) return;
        const height = rows * rowHeight + 12;
        const index = (y: number) =>
          y < 6 || y >= height - 6 ? -1 : this.first + Math.floor((y - 6) / rowHeight);
        let snap = true;
        this.popup = showPopup(this, {
          appearance: theme(this.props).appearance,
          width,
          height,
          close: (event?: Event) => {
            // The hidden textarea scrolls its own caret into view on each edit.
            if (event?.type !== 'scroll' || event.target !== this.editor) this.dismiss();
          },
          reveal: { from, enabled: () => this.animated, onHidden: () => this.dismiss() },
          move: (_, y) => {
            this.highlighted = index(y);
          },
          pick: (_, y) => this.choose(index(y)),
          wheel: (delta) => {
            this.first = Math.max(0, Math.min(this.matches.length - rows, this.first + Math.sign(delta)));
            this.highlighted = -1;
          },
          draw: (c) => {
            const t = theme(this.props);
            panel(c, width, height, t.surface, t.border);
            c.font = t.font.replace(/([\d.]+)pr\b/g, '$1px');
            const row = this.highlighted - this.first;
            const current = this.spring('suggestion', row, 30, row < 0 || snap);
            snap = row < 0;
            if (row >= 0) {
              c.fillStyle = t.soft;
              c.beginPath();
              c.roundRect(6, 6 + Math.max(0, current) * rowHeight, width - 12, rowHeight, 7);
              c.fill();
            }
            for (let j = 0; j < rows; j++) {
              c.fillStyle = j === row ? t.accent : t.text;
              drawText(c, this.matches[this.first + j], 15, 6 + (j + 0.5) * rowHeight, width - 32);
            }
            if (this.matches.length > rows) {
              c.fillStyle = t.border;
              const scale = (height - 12) / this.matches.length;
              c.fillRect(width - 5, 6 + this.first * scale, 3, rows * scale);
            }
          },
        });
      },
    });
    ui.dismiss = ui.dismiss.bind(ui);
    scope.onCleanup(() => {
      ui.dismiss();
    });
    const field = paintBase;
    return (b: Brush) => {
      field(b);
      if (ui.expanded) ui.suggest();
      ui.popup?.paint();
    };
  },
  { focusable: true, width: 200, height: 40 }
);
export type AutoComplete = Interactive<AutoCompleteProps> & { select(start?: number, end?: number): void };
export const AutoComplete = AutoCompleteLayer.surface as LayerSurface<AutoComplete>;

export interface InputOTPProps extends Styled {
  value: string;
  onChange: (value: string) => void;
  onComplete?: (code: string) => void;
  length?: number;
  label?: string;
  readOnly?: boolean;
  error?: boolean;
}

/** One input preserves native selection, paste and one-time-code autofill across cells. */

export const InputOTPLayer = /* @__PURE__ */ component<InputOTPProps>(
  'layer',
  (scope) => {
    const base = useInteractive(scope);
    const previousFocusChanged = base.focusChanged.bind(base);
    const ui = behavior(base, {
      cursor: 'text',
      field: undefined as HTMLInputElement | undefined,
      composing: false,
      get size() {
        const { length = 6 } = this.props;
        return Number.isFinite(length) ? Math.max(1, Math.min(32, Math.floor(length))) : 6;
      },
      digits(value: string) {
        return value
          .replace(/[０-９]/g, (ch) => String(ch.charCodeAt(0) - 0xff10))
          .replace(/\D/g, '')
          .slice(0, this.size);
      },
      press(x: number) {
        const e = this.field;
        if (!e) return;
        const i = Math.max(
          0,
          Math.min(e.value.length, this.size - 1, Math.floor((x * this.size) / this.config.width))
        );
        e.setSelectionRange(i, i + 1);
        this.invalidate();
      },
      activate() {},
      focusChanged(active: boolean) {
        previousFocusChanged(active);
        if (!active) {
          this.editing = this.composing = false;
          const old = this.field;
          this.field = undefined;
          old?.remove();
          return;
        }
        const e = (this.field = document.createElement('input'));
        this.editing = true;
        e.type = 'text';
        e.inputMode = 'numeric';
        e.autocomplete = 'one-time-code';
        e.tabIndex = -1;
        e.readOnly = !!this.props.readOnly;
        e.setAttribute(
          'aria-label',
          this.props.label ?? (this.props.locale === 'en' ? 'Verification code' : '验证码')
        );
        e.style.cssText =
          'position:fixed;opacity:0;pointer-events:none;width:1px;height:1px;padding:0;border:0;font-size:16px;z-index:-1';
        e.value = this.digits(this.props.value);
        const r = bounds(this);
        e.style.left = r.x + 'px';
        e.style.top = r.y + 'px';
        document.body.append(e);
        e.onblur = () => {
          if (this.field === e && this.host?.active === this) this.host.focus();
        };
        e.onkeydown = (ev) => {
          if (this.field !== e || ev.isComposing || this.composing) return;
          if (ev.key === 'Tab') return this.host?.handle(ev);
          if (ev.key === 'Escape') {
            ev.preventDefault();
            this.host?.focus();
            this.host?.canvas.focus({ preventScroll: true });
          }
        };
        const sync = () => {
          if (this.field !== e || this.composing || this.props.readOnly || !this.interactive) return;
          const value = this.digits(e.value);
          if (value !== e.value) {
            const position = this.digits(e.value.slice(0, e.selectionStart ?? e.value.length)).length;
            e.value = value;
            e.setSelectionRange(position, position);
          }
          this.invalidate();
          if (value === this.props.value) return;
          const full = value.length === this.size;
          this.props.onChange(value);
          if (!this.disposed && full) this.props.onComplete?.(value);
        };
        e.onbeforeinput = (ev) => {
          if (!ev.isComposing && ev.inputType === 'insertText' && ev.data && !this.digits(ev.data))
            ev.preventDefault();
        };
        e.onpaste = (ev) => {
          const text = ev.clipboardData?.getData('text/plain');
          if (!text || this.props.readOnly || !this.interactive || this.field !== e || this.composing)
            return;
          ev.preventDefault();
          const digits = this.digits(text);
          if (!digits) return;
          if (digits.length === this.size) e.value = digits;
          else e.setRangeText(digits, e.selectionStart ?? 0, e.selectionEnd ?? 0, 'end');
          sync();
        };
        e.addEventListener('compositionstart', () => {
          if (this.field === e) this.composing = true;
        });
        e.addEventListener('compositionend', () => {
          if (this.field !== e) return;
          this.composing = false;
          sync();
        });
        e.oninput = sync;
        e.onselect = e.onkeyup = () => {
          if (this.field === e) this.invalidate();
        };
        e.focus({ preventScroll: true });
        e.setSelectionRange(e.value.length, e.value.length);
      },
    });
    return (b: Brush) => {
      const { width: w, height: h } = ui.config,
        t = theme(ui.props);
      const { disabled, readOnly, error } = ui.props;

      const value = ui.digits(ui.props.value),
        n = ui.size;
      const field = ui.field;
      if (field) {
        field.readOnly = !!readOnly;
        if (!ui.composing && field.value !== value) field.value = value;
      }
      const start = field?.selectionStart ?? -1;
      const end = field?.selectionEnd ?? -1;
      const step = w / n;
      const gap = Math.min(7, step * 0.16);
      const width = step - gap;
      if (width < 3 || h < 6) return;
      for (let i = 0; i < n; i++) {
        const cx = (i + 0.5) * step;
        const selected = start < end && i >= start && i < end;
        const active = ui.focused && (selected || (start === end && i === Math.min(n - 1, start)));
        const color = error ? '#d04635' : active ? t.accent : t.border;
        b.circleRect([cx - width / 2, 2, width, h - 4, Math.min(8, width / 4, (h - 4) / 2)], {
          fillStyle: disabled || selected ? t.soft : t.surface,
          strokeStyle: color,
          lineWidth: (active ? 1.7 : 1) * ui.PR,
        });
        if (value[i]) {
          brushLabel(b, ui.PR, value[i], [cx, h / 2, width - 2], {
            font: '600 ' + Math.min(21, h * 0.45, width * 0.68) + 'pr ui-monospace,monospace',
            textAlign: 'center',
            textBaseline: 'middle',
            fillStyle: disabled ? t.muted : t.text,
          });
        } else if (active && !readOnly) {
          b.rect([cx - 0.75, h * 0.29, 1.5, h * 0.42], { fillStyle: color });
        }
      }
    };
  },
  { focusable: true, width: 270, height: 48 }
);
export type InputOTP = Interactive<InputOTPProps>;
export const InputOTP = InputOTPLayer.surface as LayerSurface<InputOTP>;

export interface InputTagProps extends Styled {
  value: readonly string[];
  onChange: (tags: string[]) => void;
  placeholder?: string;
  maxTags?: number;
  readOnly?: boolean;
  label?: string;
}

interface DraftProps extends InputProps {
  full: boolean;
  add: (text: string) => void;
  removeLast: () => void;
}
const separators = /[,，\n]/;

const TagDraftLayer = /* @__PURE__ */ component<DraftProps>(
  'layer',
  (scope) => {
    const { ui: base, paint: paintBase } = useInput(scope);
    const previousFocusChanged = base.focusChanged.bind(base);
    const ui = behavior(base, {
      focusChanged(active: boolean) {
        previousFocusChanged(active);
        const e = this.editor;
        if (!e) return;
        const signal = this.editorSignal;
        if (this.props.full) e.readOnly = true;
        const editable = () =>
          this.editor === e && this.interactive && !this.props.readOnly && !this.composing;
        e.addEventListener(
          'keydown',
          (ev) => {
            if (ev.isComposing || ev.keyCode === 229 || !editable()) return;
            if (ev.key === 'Enter' || separators.test(ev.key)) {
              ev.preventDefault();
              ev.stopImmediatePropagation();
              this.props.add(e.value);
              e.value = '';
            } else if (ev.key === 'Backspace' && !e.value) {
              ev.preventDefault();
              if (!ev.repeat) this.props.removeLast();
            }
          },
          { capture: true, signal }
        );
        e.addEventListener(
          'paste',
          (ev) => {
            const text = ev.clipboardData?.getData('text/plain');
            if (!text || !editable() || this.props.full || !separators.test(text)) return;
            ev.preventDefault();
            this.props.add(e.value.slice(0, e.selectionStart) + text + e.value.slice(e.selectionEnd));
            e.value = '';
          },
          { signal }
        );
      },
    });
    const field = paintBase;
    return (b: Brush) => {
      field(b);
      if (ui.editor && ui.props.full) ui.editor.readOnly = true;
    };
  },
  { focusable: true }
);
type TagDraft = Interactive<DraftProps>;
const TagDraft = TagDraftLayer.surface as LayerSurface<TagDraft>;

/** Tags live above a regular Input so the draft retains its IME and selection behavior. */

export const InputTagLayer = /* @__PURE__ */ component<InputTagProps>(
  'layer',
  (scope) => {
    const page = scope.signal(0),
      draftText = scope.signal('');
    const ui = behavior(scope.node, {
      hits: [] as { left: number; right: number; action: () => void }[],
      rowHeight: 0,
      remove(index: number) {
        const { value, disabled, readOnly, onChange } = this.props;
        if (disabled || readOnly || index < 0 || index >= value.length) return;
        page.value = 0;
        onChange(value.filter((_, i) => index !== i));
      },
      add(text: string) {
        const { value, disabled, readOnly, onChange, maxTags = Infinity } = this.props;
        if (disabled || readOnly) return;
        const next = [...value];
        const seen = new Set(value);
        for (const tag of text.split(separators)) {
          if (next.length >= maxTags) break;
          const normalized = tag.trim();
          if (normalized && !seen.has(normalized)) {
            next.push(normalized);
            seen.add(normalized);
          }
        }
        draftText.value = '';
        page.value = 0;
        if (next.length > value.length) onChange(next);
      },
    });
    ui.add = ui.add.bind(ui);
    scope.onMount(() => {
      ui.addEventListener('click', ({ x, y, event }) => {
        if (y > ui.rowHeight || ui.props.disabled) return;
        const hit = ui.hits.find(({ left, right }) => x >= left && x < right);
        if (!hit) return;
        event.stopPropagation();
        hit.action();
      });
    });
    return (b: Brush) => {
      const { width: w, height: h } = ui.config,
        t = theme(ui.props);
      const { value, placeholder, disabled, readOnly, locale, label, maxTags } = ui.props;
      const writable = !disabled && !readOnly;
      const inputHeight = Math.min(h, 42, value.length ? Math.max(24, h / 2) : h);
      ui.hits = [];
      ui.rowHeight = value.length ? Math.max(0, h - inputHeight - 5) : 0;
      if (ui.rowHeight >= 14 && w >= 55) {
        const measure = brushMeasure(b, ui.PR, t.font);
        const start = page.value < value.length ? page.value : 0;
        const height = Math.min(31, ui.rowHeight);
        const y = (ui.rowHeight - height) / 2;
        const extra = writable ? 33 : 18;
        let x = 2;
        let i = start;
        for (; i < value.length; i++) {
          const more = i + 1 < value.length || start > 0;
          const available = w - x - (more ? 52 : 2);
          const natural = measure(value[i]) + extra;
          if (available < extra + 5 || (natural > available && i !== start)) break;
          const width = Math.min(natural, available);
          b.circleRect([x, y, width, height, 7], { fillStyle: t.soft });
          brushLabel(b, ui.PR, value[i], [x + 9, ui.rowHeight / 2, width - extra], {
            font: t.font,
            textBaseline: 'middle',
            fillStyle: t.accent,
          });
          if (writable) {
            const index = i;
            const cx = x + width - 13,
              cy = ui.rowHeight / 2;
            b.lines(
              [
                [cx - 3, cy - 3, cx + 3, cy + 3],
                [cx + 3, cy - 3, cx - 3, cy + 3],
              ],
              {
                strokeStyle: t.accent,
                lineWidth: ui.PR * 1.5,
                lineCap: 'round',
              }
            );
            ui.hits.push({ left: cx - 11, right: cx + 11, action: () => ui.remove(index) });
          }
          x += width + 6;
        }
        if (start || i < value.length) {
          const next = i < value.length ? i : 0;
          brushLabel(b, ui.PR, next ? '+' + (value.length - next) : '↺', [w - 24, ui.rowHeight / 2, 40], {
            font: t.font,
            textAlign: 'center',
            textBaseline: 'middle',
            fillStyle: t.muted,
          });
          ui.hits.push({ left: w - 46, right: w, action: () => (page.value = next) });
        }
      }
      const full = maxTags !== undefined && value.length >= maxTags;
      const input = useRenderNode<DraftProps>(TagDraft, { key: 'draft', width: w, height: inputHeight });
      input({
        disabled,
        readOnly,
        locale,
        label,
        full,
        theme: ui.props.theme,
        onFocusVisible: ui.props.onFocusVisible,
        value: draftText.value,
        placeholder: full
          ? locale === 'en'
            ? 'Tag limit reached'
            : '标签已满'
          : placeholder ?? (locale === 'en' ? 'Add a tag' : '添加标签'),
        onChange: (draft) => {
          draftText.value = draft;
        },
        add: ui.add,
        removeLast: () => ui.remove(value.length - 1),
      }).paste({ y: h - inputHeight });
    };
  },
  { width: 280, height: 44 }
);
export type InputTag = RenderNode<InputTagProps>;
export const InputTag = InputTagLayer.surface as LayerSurface<InputTag>;
