import { normalize, caption, type Base, type Props, type Caption, type Node } from 'motmot/runtime';
import { ButtonLayer, type ButtonProps } from '../controls';
import { InputLayer, TextareaLayer, type InputProps } from '../input';
export { uiHost } from './host';
export { Pressable, type PressableProps } from './pressable';
export { Checkbox, RadioGroup, Collapse, Dialog, Container } from './components';
export { Grid } from 'motmot/runtime';
export * from './catalog';

export interface ActionProps extends Base, Omit<ButtonProps, 'text' | 'action' | 'face'> {
  onClick: () => void;
}
export interface EditorProps extends Base, Omit<InputProps, 'insets'> {}
export function Button({ children, text, onClick, ...props }: Props & ActionProps & Caption): Node {
  return ButtonLayer({ ...props, text: caption(children ?? text), action: onClick });
}
export function button(text: string, { onClick, ...props }: ActionProps): Node {
  return ButtonLayer({ ...props, text, action: onClick });
}
export function Input(props: Props & EditorProps): Node {
  return InputLayer(normalize(props));
}
export function Textarea(props: Props & EditorProps): Node {
  return TextareaLayer(normalize(props));
}
export const input = Input;
export const textarea = Textarea;
