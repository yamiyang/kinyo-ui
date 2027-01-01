import {
  Column,
  Row,
  Text,
  View,
  ScrollView,
  component,
  type Children,
  type Props,
  type Node,
} from 'motmot/runtime';
import { Pressable } from './pressable';

function renderCollapse({
  open,
  onChange,
  title,
  label,
  children,
  ...props
}: Props & {
  open: boolean;
  onChange: (next: boolean) => void;
  title: Children;
  label: string;
  children: Children | (() => Children);
}): Node {
  return Column({
    ...props,
    children: [
      Pressable({ key: 'toggle', label, onClick: () => onChange(!open), children: title }),
      open
        ? View({ key: 'content', children: typeof children === 'function' ? children() : children })
        : null,
    ],
  });
}
type Option = { label: string; description?: string; disabled?: boolean };
type CheckProps = Props & Option & { checked: boolean; onChange: (checked: boolean) => void };
function choice({ label, description, checked, onChange, ...props }: CheckProps, radio: boolean) {
  return Pressable({
    ...props,
    label,
    semantics: { ...props.semantics, role: radio ? 'radio' : 'checkbox', checked },
    onClick: () => onChange(!checked),
    children: Row({
      gap: 8,
      alignItems: 'center',
      children: [
        View({
          width: 18,
          height: 18,
          flexShrink: 0,
          borderRadius: radio ? 9 : 4,
          borderWidth: 1,
          borderColor: '#64748b',
          padding: 3,
          children: checked && View({ flex: 1, borderRadius: radio ? 8 : 2, backgroundColor: '#2563eb' }),
        }),
        Column({
          flex: 1,
          children: [
            Text({ children: label }),
            description && Text({ children: description, color: '#64748b', fontSize: 13 }),
          ],
        }),
      ],
    }),
  });
}
export const Checkbox = /* @__PURE__ */ component<CheckProps>(() => (props) => choice(props, false));
function renderRadios<T extends string | number>({
  options,
  value,
  onChange,
  ...props
}: Props & {
  options: readonly (Option & { value: T })[];
  value: T;
  onChange: (value: T) => void;
}) {
  return Column({
    ...props,
    children: options.map(({ value: id, ...item }) =>
      choice(
        {
          ...item,
          key: id,
          checked: id === value,
          onChange: () => {
            if (id !== value) onChange(id);
          },
        },
        true
      )
    ),
  });
}
/** Place as the last root sibling. The panel is part of the same canvas and tab order. */
function renderDialog({
  open,
  onClose,
  label,
  children,
  ...props
}: Props & {
  open: boolean;
  onClose: () => void;
  label: string;
  children: Children | (() => Children);
}): Node {
  if (!open) return View({ key: props.key, position: 'absolute', width: 0, height: 0 });
  const panel = ScrollView({
    width: '90%',
    height: '85%',
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
    ...props,
    key: 'panel',
    onClick: (e) => e.stopPropagation(),
    children: typeof children === 'function' ? children() : children,
  });
  const root = View({
    key: props.key,
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,.38)',
    alignItems: 'center',
    justifyContent: 'center',
    semantics: { role: 'dialog', name: label },
    onClick: onClose,
    modal: onClose,
    children: panel,
  });
  return root;
}

export const Collapse = /* @__PURE__ */ component<Parameters<typeof renderCollapse>[0]>(() => renderCollapse);
export const Dialog = /* @__PURE__ */ component<Parameters<typeof renderDialog>[0]>(() => renderDialog);
// Keep one setup identity across value changes and retain generic option inference.
export const RadioGroup = /* @__PURE__ */ component<Parameters<typeof renderRadios>[0]>(
  () => renderRadios
) as typeof renderRadios;

/** A centered content column. Its children remain ordinary keyed Motmot nodes. */
export const Container = /* @__PURE__ */ component<Props & { contentWidth?: number }>(
  () =>
    ({ children, contentWidth, ...props }) =>
      View({
        ...props,
        alignItems: 'center',
        children: View({ width: '100%', maxWidth: contentWidth, flex: 1, overflow: 'hidden', children }),
      })
);
