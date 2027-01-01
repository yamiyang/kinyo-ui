import { usePressable, type ButtonProps } from '../controls';
import type { Theme } from '../theme';
import type { Brush } from 'motmot/core';
import { component, View, type Props, type Children, type ContainerProps, type Node } from 'motmot/runtime';

// Reuse the same input host as Button, including focus traversal, pointer
// cancellation, touch slop, Space release and semantic activation.
export const Feedback = /* @__PURE__ */ component<ButtonProps & { customFeedback: boolean }>(
  'layer',
  (scope) => {
    const ui = usePressable(scope);
    ui.press = () => ui.hold('mouse');
    ui.activate = () => {
      if (ui.interactive) ui.props.action();
    };
    return (b: Brush) => {
      if (ui.props.disabled) return;
      const w = ui.config.width,
        h = ui.config.height;
      const color = ui.props.theme?.accent ?? '#2563eb';
      const r = Math.min(6, w / 2, h / 2);
      if ((ui.held || ui.hovered) && !ui.props.customFeedback)
        b.circleRect([0, 0, w, h, r], { fillStyle: color, globalAlpha: ui.held ? 0.16 : 0.08 });
      if (ui.showFocus && w > 3 && h > 3)
        b.circleRect([1, 1, w - 2, h - 2, r], { strokeStyle: color, lineWidth: 2 * ui.PR });
    };
  },
  { focusable: true }
);
export type PressableProps = Props &
  Omit<ContainerProps, 'onClick'> & {
    label: string;
    onClick: () => void;
    disabled?: boolean;
    children?: Children;
    theme?: Partial<Theme>;
  };
export const Pressable = /* @__PURE__ */ component<PressableProps>(
  () =>
    function render({ label, onClick, disabled, children, theme, ref, testId, semantics, ...props }): Node {
      const feedback: ButtonProps & { customFeedback: boolean } = {
        text: label,
        disabled,
        action: onClick,
        theme: { ...theme, appearance: 'web' },
        customFeedback: /(?:^|[ :])(?:hover|active):bg-/.test(props.className ?? ''),
      };
      const overlay = Feedback({
        ...feedback,
        ref,
        testId,
        semantics: { ...semantics, name: semantics?.name ?? label },
        position: 'absolute',
        coverPadding: true,
      });
      const container = View({
        ...props,
        disabled: !!disabled,
        children: [View({ semantics: { private: true }, flexGrow: 1, flexShrink: 1, children }), overlay],
      });
      return container;
    }
);
