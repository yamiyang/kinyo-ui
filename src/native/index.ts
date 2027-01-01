import {
  mot,
  Control,
  normalize,
  caption,
  type Base,
  type Props,
  type Caption,
  type Node,
} from 'motmot/runtime';
import * as UI from '../index';
import { buttonStyle, editorStyle, measureButton, measureEditor } from './style';
export { uiHost } from './host';
export { Pressable, type PressableProps } from './pressable';
export { Checkbox, RadioGroup, Collapse, Dialog, Container } from './components';
export { Grid } from 'motmot/runtime';
export * from './catalog';

export interface ActionProps extends Base, Omit<UI.ButtonProps, 'text' | 'action' | 'face'> {
  onClick: () => void;
}
export interface EditorProps extends Base, Omit<UI.InputProps, 'insets'> {}

const Command = /* @__PURE__ */ mot<ActionProps & { text: string }>(
  () =>
    ({ onClick, text, key, ref, testId, onMount, semantics, className, style, ...options }) =>
      Control<UI.ButtonProps>({
        component: UI.Button,
        key,
        ref,
        testId,
        onMount,
        semantics,
        className,
        style,
        disabled: options.disabled,
        resolveStyle: buttonStyle,
        measureContent: measureButton,
        props: { ...options, text, action: onClick },
      })
);
export function Button({ children, text, ...props }: Props & ActionProps & Caption): Node {
  return button(caption(children ?? text), normalize(props));
}
export function button(text: string, props: ActionProps): Node {
  return Command({ text, ...props });
}

function editor(component: typeof UI.Input) {
  const measureContent = measureEditor(component === UI.Textarea);
  return mot<EditorProps>(
    () =>
      ({ key, ref, testId, onMount, semantics, className, style, ...props }) =>
        Control<UI.InputProps>({
          component,
          key,
          ref,
          testId,
          onMount,
          semantics,
          className,
          style,
          props,
          disabled: props.disabled,
          measureContent,
          resolveStyle: editorStyle,
        })
  );
}
export const input = /* @__PURE__ */ editor(UI.Input);
export const textarea = /* @__PURE__ */ editor(UI.Textarea);
export function Input(props: Props & EditorProps): Node {
  return input(normalize(props));
}
export function Textarea(props: Props & EditorProps): Node {
  return textarea(normalize(props));
}
