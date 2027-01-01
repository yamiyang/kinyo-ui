import { component, type LayerSurface } from 'motmot/runtime';
import type { RenderNode } from 'motmot/core';

import { Brush } from 'motmot/core';
import { brushLabel } from 'motmot-text';
import { Styled, theme } from './theme';

export interface MessageProps extends Styled {
  text: string;
  type?: 'info' | 'success' | 'warning' | 'error';
}
export interface MessageOptions extends MessageProps {
  /** Milliseconds. Use zero to keep the message until dismissed. */
  duration?: number;
  onClose?: () => void;
}
export interface MessageHandle {
  close(): void;
}

type Entry = MessageHandle & { canvas: HTMLCanvasElement; view: Message };
const messages: Entry[] = [];
const height = 46;
function position() {
  const width = Math.max(1, Math.min(348, window.innerWidth - 24));
  messages.forEach(({ canvas, view }, i) => {
    view.resize(width, height, window.devicePixelRatio || 1);
    canvas.style.top = 16 + i * (height + 8) + 'px';
  });
}
function clearMessages() {
  for (const entry of messages.slice()) entry.close();
}

/** Render inline as a layer or call Message.show() for a temporary browser overlay. */
function show(options: MessageOptions): MessageHandle {
  if (typeof document === 'undefined' || !document.body)
    throw Error('Message.show requires a browser document');
  const { duration = 2400, onClose, ...props } = options;
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'status');
  canvas.setAttribute('aria-label', props.text);
  canvas.style.cssText =
    'position:fixed;left:50%;transform:translateX(-50%);z-index:2147483646;cursor:pointer;filter:drop-shadow(0 4px 10px rgba(16,24,40,.14))';
  const view = new Message({ canvas, width: Math.max(1, Math.min(348, innerWidth - 24)), height });
  view.init(props);
  let timer: number | undefined;
  const close = () => {
    const index = messages.indexOf(entry);
    if (index < 0) return;
    messages.splice(index, 1);
    window.clearTimeout(timer);
    canvas.removeEventListener('click', close);
    canvas.remove();
    view.destroy();
    if (!messages.length) {
      window.removeEventListener('resize', position);
      window.removeEventListener('pagehide', clearMessages);
    } else position();
    onClose?.();
  };
  const entry = { canvas, view, close };
  if (!messages.length) {
    window.addEventListener('resize', position);
    window.addEventListener('pagehide', clearMessages);
  }
  messages.push(entry);
  document.body.append(canvas);
  canvas.addEventListener('click', close);
  if (duration > 0 && Number.isFinite(duration)) timer = window.setTimeout(close, duration);
  if (messages.length > 3) messages[0].close();
  else position();
  return { close };
}
export const MessageLayer = /* @__PURE__ */ Object.assign(
  component<MessageProps>(
    'layer',
    (scope) => {
      const ui = scope.node;
      return (b: Brush) => {
        const { width: w, height: h } = ui.config;
        if (w < 3 || h < 3) return;
        const t = theme(ui.props),
          kind = ui.props.type ?? 'info';
        const color = { info: t.accent, success: '#15865f', warning: '#ad6509', error: '#bd3543' }[kind];
        b.circleRect([1, 1, w - 2, h - 2, Math.min(12, (w - 2) / 2, (h - 2) / 2)], {
          fillStyle: t.surface,
          strokeStyle: t.border,
          lineWidth: ui.PR,
        });
        if (w < 44 || h < 20) return;
        b.circle([23, h / 2, 9], { fillStyle: color });
        brushLabel(b, ui.PR, { info: 'i', success: '✓', warning: '!', error: '×' }[kind], [23, h / 2], {
          font: 'bold 13pr system-ui',
          fillStyle: '#fff',
          textAlign: 'center',
          textBaseline: 'middle',
        });
        if (w > 56)
          brushLabel(b, ui.PR, ui.props.text, [43, h / 2, w - 56], {
            font: t.font,
            textBaseline: 'middle',
            fillStyle: t.text,
          });
      };
    },
    { width: 300, height: 52 }
  ),
  { show }
);
export type Message = RenderNode<MessageProps>;
export const Message = /* @__PURE__ */ Object.assign(MessageLayer.surface, { show }) as {
  show: typeof show;
} & LayerSurface<Message>;
