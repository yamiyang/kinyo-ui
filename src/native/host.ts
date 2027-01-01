import type { ControlHost, SemanticRole } from 'motmot/runtime';
import { Feedback } from './pressable';
import { measureTypography } from './style';
import {
  Button,
  Checkbox,
  Input,
  Textarea,
  AutoComplete,
  isInteractive,
  Link,
  Select,
  Slider,
  Switch,
  Typography,
  bindFocusTraversal,
  focusedUI,
  blurUI,
  blurDetachedUI,
  dismissPopup,
} from '../layers';

// Only the library knows the intrinsic measurements and interaction protocol of its controls.
// Explicit measurements supplied by a layer take precedence in the runtime.
export const uiHost: ControlHost = {
  measure({ component, props }, style, brush, ratio) {
    if (component === Typography && props.maxLines === 1) {
      return measureTypography(props, { brush, pixelRatio: ratio, style });
    }
  },
  bindTraversal: bindFocusTraversal,
  active: focusedUI,
  blur: blurUI,
  blurDetached: blurDetachedUI,
  dismiss: dismissPopup,
  editing: (canvas) => !!focusedUI(canvas)?.editing,
  tabStop: ({ component, props }) => !props.disabled && Reflect.get(component, 'focusable') === true,
  focus(element) {
    if (!isInteractive(element) || !element.interactive) return false;
    element.focus();
    return !!element.host?.isCurrent(element);
  },
  focusVisible(element) {
    if (isInteractive(element)) element.props.onFocusVisible?.();
  },
  select(element, start, end) {
    if (
      !(element instanceof Input || element instanceof Textarea || element instanceof AutoComplete) ||
      !element.interactive
    )
      return false;
    element.select(start, end);
    return element.editing;
  },
  describe(element, props, zh) {
    const data = props as {
      password?: boolean;
      label?: string;
      placeholder?: string;
      disabled?: boolean;
      text?: string;
      value?: unknown;
    };
    if (data.password) return { private: true };
    let role: SemanticRole | undefined, name: string | undefined;
    if (element instanceof Button || element?.constructor === Feedback.surface) {
      role = 'button';
      name = data.text;
    } else if (element instanceof Input || element instanceof Textarea || element instanceof AutoComplete) {
      role = 'textbox';
      name = data.label ?? data.placeholder ?? (zh ? '输入框' : 'Input');
    } else if (element instanceof Switch) {
      role = 'switch';
      name = zh ? '开关' : 'Switch';
    } else if (element instanceof Checkbox) {
      role = 'checkbox';
      name = zh ? '复选框' : 'Checkbox';
    } else if (element instanceof Select) {
      role = 'combobox';
      name = data.placeholder ?? (zh ? '选择' : 'Select');
    } else if (element instanceof Slider) {
      role = 'slider';
      name = zh ? '滑块' : 'Slider';
    } else if (element instanceof Link) {
      role = 'link';
      name = data.text;
    }
    const widget = isInteractive(element) ? element : undefined;
    return {
      role,
      name,
      disabled: data.disabled || !!(widget && !widget.interactive),
      checked:
        (role === 'switch' || role === 'checkbox') && typeof data.value === 'boolean'
          ? data.value
          : undefined,
      editor:
        element instanceof Input || element instanceof Textarea || element instanceof AutoComplete
          ? element
          : undefined,
      focusable: !!widget,
      activate:
        widget && role && role !== 'textbox' && role !== 'slider'
          ? () => {
              if (!widget.disposed && widget.interactive)
                widget.activate(widget.config.width / 2, widget.config.height / 2);
            }
          : undefined,
    };
  },
};
