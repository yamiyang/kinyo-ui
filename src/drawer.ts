import { component, type LayerSurface } from 'motmot/runtime';

import { behavior } from './behavior';
import { useInteractive, type Interactive } from './focus';
import type { Brush } from 'motmot/core';
import { brushLabel, drawText, layoutText, metrics } from 'motmot-text';

import { webField } from './popup';
import { type Styled, theme } from './theme';

export interface DrawerProps extends Styled {
  trigger: string;
  title: string;
  text: string;
  placement?: 'left' | 'right';
  /** Preferred panel width in logical pixels. The mask stays reachable on phones. */
  width?: number;
  closeText?: string;
  /** Set open to control visibility. Feed requests back through onOpenChange. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** User dismissal only. Prop changes and disposal are silent. */
  onClose?: () => void;
}

export const DrawerLayer = /* @__PURE__ */ component<DrawerProps>(
  'layer',
  (scope) => {
    const base = useInteractive(scope);
    const previousKey = base.key.bind(base);
    const ui = behavior(base, {
      localOpen: false,
      layer: undefined as { update(next: boolean): void; remove(): void } | undefined,
      request(open: boolean) {
        if (
          this.disposed ||
          !this.host ||
          !this.interactive ||
          (this.props.open ?? this.localOpen) === open
        )
          return;
        if (this.props.open === undefined) {
          this.localOpen = open;
          this.sync();
          this.invalidate();
        }
        this.props.onOpenChange?.(open);
        if (!open && !this.disposed) this.props.onClose?.();
      },
      activate() {
        this.request(true);
      },
      key(e: KeyboardEvent) {
        if (e.repeat && (e.key === 'Enter' || e.key === ' ')) return e.preventDefault();
        previousKey(e);
      },
      sync() {
        if (!this.host || !this.interactive) {
          this.localOpen = false;
          this.layer?.remove();
          return;
        }
        const open = this.props.open ?? this.localOpen;
        this.localOpen = open;
        if (open && !this.layer) this.layer = this.mount();
        this.layer?.update(open);
      },
      // The modal owns focus and spans the whole viewport.
      // Keep a single surface through resize, reversal and the final exit frame.
      mount() {
        const previous = document.activeElement;
        const canvas = document.createElement('canvas');
        canvas.tabIndex = 0;
        canvas.setAttribute('role', 'dialog');
        canvas.setAttribute('aria-modal', 'true');
        canvas.style.cssText = 'position:fixed;inset:0;z-index:2147483646;touch-action:none;outline:none;';
        const c = canvas.getContext('2d')!;
        const listeners = new AbortController();
        const events = { signal: listeners.signal };
        let width = 0,
          height = 0,
          left = 0,
          panelWidth = 0;
        let scroll = 0,
          maxScroll = 0;
        let paragraph: ReturnType<typeof layoutText> | undefined;
        let source = '',
          typeface = '',
          measureWidth = 0;
        let open = true,
          phase = 0,
          last = performance.now();
        let frame: number | undefined;
        let hover = '',
          keyboard = previous?.matches(':focus-visible') ?? false;
        let footer = false;
        const remove = () => {
          if (listeners.signal.aborted) return;
          listeners.abort();
          if (frame !== undefined) cancelAnimationFrame(frame);
          const restore = document.activeElement === canvas;
          canvas.remove();
          this.layer = undefined;
          if (!restore) return;
          if (previous === this.host?.canvas && !this.disposed && this.interactive) this.focus();
          else if (previous instanceof HTMLElement && previous.isConnected)
            previous.focus({ preventScroll: true });
        };

        const hit = (x: number, y: number) => {
          x -= left;
          if (x < 0 || x >= panelWidth) return 'mask';
          if (x >= panelWidth - 52 && y < 52) return 'close';
          if (footer && y >= height - 58 && y < height - 18 && x >= panelWidth - 124 && x < panelWidth - 20)
            return 'button';
          return '';
        };
        const paint = () => {
          const t = theme(this.props);
          const { placement, width: preferred = 360, title, text, closeText, locale } = this.props;
          const ratio = window.devicePixelRatio || 1;
          width = window.innerWidth;
          height = window.innerHeight;
          const w = Math.round(width * ratio),
            h = Math.round(height * ratio);
          if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
          }
          canvas.style.width = width + 'px';
          canvas.style.height = height + 'px';
          panelWidth = Math.min(
            Math.max(1, width - Math.min(32, width * 0.12)),
            Number.isFinite(preferred) ? Math.max(160, preferred) : 360
          );
          const fraction = phase * phase * (3 - 2 * phase);
          left = placement === 'left' ? -panelWidth * (1 - fraction) : width - panelWidth * fraction;
          c.setTransform(ratio, 0, 0, ratio, 0, 0);
          c.clearRect(0, 0, width, height);
          c.fillStyle = 'rgba(16,19,25,' + 0.34 * fraction + ')';
          c.fillRect(0, 0, width, height);
          c.translate(left, 0);
          c.fillStyle = t.surface;
          c.fillRect(0, 0, panelWidth, height);
          c.fillStyle = t.border;
          c.fillRect(0, 56, panelWidth, 1);
          c.textBaseline = 'middle';
          c.textAlign = 'left';
          c.font = '600 18px system-ui, sans-serif';
          c.fillStyle = t.text;
          drawText(c, title, 20, 28, panelWidth - 76);
          const rect = (x: number, y: number, w: number, h: number) => {
            c.beginPath();
            c.roundRect(x, y, w, h, 8);
          };
          footer = height >= 180 && panelWidth >= 144;
          const x = panelWidth - 28;
          if (hover === 'close' || (keyboard && !footer)) {
            rect(x - 17, 11, 34, 34);
            c.fillStyle = t.soft;
            c.fill();
          }
          c.strokeStyle = t.text;
          c.lineWidth = 1.8;
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(x - 5, 23);
          c.lineTo(x + 5, 33);
          c.moveTo(x + 5, 23);
          c.lineTo(x - 5, 33);
          c.stroke();

          const bodyWidth = Math.max(1, panelWidth - 40);
          const bodyHeight = Math.max(0, height - (footer ? 154 : 84));
          c.font = t.font.replace(/([\d.]+)pr\b/g, '$1px');
          if (!paragraph || source !== text || typeface !== c.font || measureWidth !== bodyWidth) {
            if (source !== text) scroll = 0;
            source = text;
            typeface = c.font;
            measureWidth = bodyWidth;
            paragraph = layoutText(text, {
              width: bodyWidth,
              lineHeight: 22,
              measure: (s) => metrics(c, s).width,
            });
          }
          maxScroll = Math.max(0, paragraph.height - bodyHeight);
          scroll = Math.min(scroll, maxScroll);
          c.save();
          c.beginPath();
          c.rect(20, 72, bodyWidth, bodyHeight);
          c.clip();
          c.fillStyle = t.text;
          const first = Math.floor(scroll / 22);
          const end = Math.min(paragraph.lines.length, Math.ceil((scroll + bodyHeight) / 22));
          for (let i = first; i < end; i++)
            drawText(c, paragraph.lines[i].text, 20, 83 + paragraph.lines[i].y - scroll);
          c.restore();
          if (maxScroll) {
            const bar = (bodyHeight * bodyHeight) / paragraph.height;
            c.fillStyle = t.border;
            c.fillRect(panelWidth - 8, 72 + ((bodyHeight - bar) * scroll) / maxScroll, 3, bar);
          }
          if (footer) {
            c.fillStyle = t.border;
            c.fillRect(0, height - 76, panelWidth, 1);
            if (keyboard) {
              rect(panelWidth - 127, height - 61, 110, 46);
              c.strokeStyle = t.accent;
              c.stroke();
            }
            rect(panelWidth - 124, height - 58, 104, 40);
            c.fillStyle = hover === 'button' ? t.hover : t.accent;
            c.fill();
            c.fillStyle = '#fff';
            c.textAlign = 'center';
            drawText(
              c,
              closeText ?? (locale === 'en' ? 'Close' : '关闭'),
              panelWidth - 72,
              height - 38,
              88
            );
          }
        };
        const tick = () => {
          frame = undefined;
          const now = performance.now();
          phase = this.animated
            ? Math.max(0, Math.min(1, phase + (now - last) / (open ? 215 : -155)))
            : open
            ? 1
            : 0;
          last = now;
          if (!open && !phase) return remove();
          paint();
          if (open ? phase < 1 : phase > 0) frame = requestAnimationFrame(tick);
        };
        const update = (next: boolean) => {
          if (canvas.getAttribute('aria-label') !== this.props.title)
            canvas.setAttribute('aria-label', this.props.title);
          if (canvas.getAttribute('aria-description') !== this.props.text)
            canvas.setAttribute('aria-description', this.props.text);
          if (!canvas.isConnected) {
            document.body.append(canvas);
            canvas.focus({ preventScroll: true });
          }
          if (open !== next) last = performance.now();
          open = next;
          if (frame !== undefined) cancelAnimationFrame(frame);
          tick();
        };
        const scrollBy = (dy: number) => {
          const next = Math.min(maxScroll, Math.max(0, scroll + dy));
          if (next === scroll) return;
          scroll = next;
          paint();
        };
        canvas.addEventListener(
          'keydown',
          (e) => {
            e.stopPropagation();
            if (e.key === 'Tab') {
              e.preventDefault();
              keyboard = true;
              paint();
            } else if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              if (open && !e.repeat) this.request(false);
            } else {
              const offsets = {
                ArrowDown: 22,
                ArrowUp: -22,
                PageDown: height * 0.7,
                PageUp: -height * 0.7,
                Home: -maxScroll,
                End: maxScroll,
              };
              if (!Object.prototype.hasOwnProperty.call(offsets, e.key)) return;
              e.preventDefault();
              scrollBy(offsets[e.key as keyof typeof offsets]);
            }
          },
          events
        );
        canvas.addEventListener(
          'wheel',
          (e) => {
            e.preventDefault();
            scrollBy(e.deltaY);
          },
          { ...events, passive: false }
        );
        let start = '',
          touchY = 0;
        canvas.addEventListener(
          'pointerdown',
          (e) => {
            start = hit(e.offsetX, e.offsetY);
            touchY = e.clientY;
          },
          events
        );
        canvas.addEventListener(
          'pointermove',
          (e) => {
            if (e.pointerType === 'touch') {
              start = '';
              scrollBy(touchY - e.clientY);
              touchY = e.clientY;
              return;
            }
            const target = hit(e.offsetX, e.offsetY);
            canvas.style.cursor = target ? 'pointer' : 'default';
            if (target === hover && !keyboard) return;
            keyboard = false;
            hover = target;
            paint();
          },
          events
        );
        canvas.addEventListener(
          'click',
          (e) => {
            const dismiss = start && start === hit(e.offsetX, e.offsetY);
            start = '';
            if (open && dismiss) this.request(false);
          },
          events
        );
        window.addEventListener('resize', paint, events);
        return { update, remove };
      },
    });
    scope.beforePaint(() => ui.sync());
    scope.onCleanup(() => {
      ui.layer?.remove();
    });
    return (b: Brush) => {
      const { width: w, height: h } = ui.config;
      const t = theme(ui.props);

      if (t.appearance === 'web') webField(b, ui, t);
      else
        b.circleRect([1, 1, w - 2, h - 2, 8], {
          fillStyle: ui.hovered && ui.interactive ? t.soft : t.surface,
          strokeStyle: ui.focused ? t.accent : t.border,
          lineWidth: ui.PR,
        });
      brushLabel(b, ui.PR, ui.props.trigger, [w / 2, h / 2, w - 16], {
        font: t.font,
        textAlign: 'center',
        textBaseline: 'middle',
        fillStyle: ui.interactive ? t.text : t.muted,
      });
    };
  },
  { focusable: true, width: 320, height: 400 }
);
export type Drawer = Interactive<DrawerProps>;
export const Drawer = DrawerLayer.surface as LayerSurface<Drawer>;
