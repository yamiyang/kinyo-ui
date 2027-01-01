import { mot, Control, normalize, type ControlType, type Props } from 'motmot/runtime';
import * as UI from '../index';
import { measureTypography, typographyStyle } from './style';

/** Preserve the typed props and the original drawing/gesture implementation of a leaf. */
export function defineControl<P extends object>(component: ControlType<P>, width: number, height: number) {
  const measure = () => ({ width, height });
  return mot<Props & P>(() => (input) => {
    const { key, ref, testId, onMount, semantics, className, style } = normalize(input);
    return Control<P>({
      key,
      ref,
      testId,
      onMount,
      semantics,
      className,
      style,
      component,
      props: input,
      measure,
    });
  });
}
export const Typography = /* @__PURE__ */ mot<Props & UI.TypographyProps>(() => (input) => {
  const { key, ref, testId, onMount, semantics, className, style } = normalize(input);
  return Control<UI.TypographyProps>({
    component: UI.Typography,
    key,
    ref,
    testId,
    onMount,
    semantics,
    className,
    style,
    props: input,
    measureContent: measureTypography,
    resolveStyle: typographyStyle,
  });
});
export const Switch = /* @__PURE__ */ defineControl(UI.Switch, 46, 28);
export const Link = /* @__PURE__ */ defineControl(UI.Link, 120, 32);
export const Select = /* @__PURE__ */ defineControl(UI.Select, 180, 40);
export const MultiSelect = /* @__PURE__ */ defineControl(UI.MultiSelect, 220, 40);
export const Tabs = /* @__PURE__ */ defineControl(UI.Tabs, 320, 44);
export const MagneticTabs = /* @__PURE__ */ defineControl(UI.MagneticTabs, 320, 44);
export const Segmented = /* @__PURE__ */ defineControl(UI.Segmented, 260, 40);
export const Slider = /* @__PURE__ */ defineControl(UI.Slider, 180, 36);
export const InputNumber = /* @__PURE__ */ defineControl(UI.InputNumber, 160, 40);
export const InputOTP = /* @__PURE__ */ defineControl(UI.InputOTP, 270, 48);
export const InputTag = /* @__PURE__ */ defineControl(UI.InputTag, 280, 44);
export const AutoComplete = /* @__PURE__ */ defineControl<UI.AutoCompleteProps>(UI.AutoComplete, 200, 40);
export const DatePicker = /* @__PURE__ */ defineControl(UI.DatePicker, 200, 40);
export const TimePicker = /* @__PURE__ */ defineControl(UI.TimePicker, 160, 40);
export const ColorPicker = /* @__PURE__ */ defineControl(UI.ColorPicker, 140, 40);
export const Rate = /* @__PURE__ */ defineControl(UI.Rate, 150, 36);
export const Pagination = /* @__PURE__ */ defineControl(UI.Pagination, 300, 40);
export const Image = /* @__PURE__ */ defineControl(UI.Image, 240, 160);
export const Video = /* @__PURE__ */ defineControl(UI.Video, 320, 180);
export const Badge = /* @__PURE__ */ defineControl(UI.Badge, 40, 28);
export const Progress = /* @__PURE__ */ defineControl(UI.Progress, 200, 24);
export const Icon = /* @__PURE__ */ defineControl(UI.Icon, 24, 24);
export const ButtonGroup = /* @__PURE__ */ defineControl(UI.ButtonGroup, 260, 40);
export const Alert = /* @__PURE__ */ defineControl(UI.Alert, 320, 64);
export const Avatar = /* @__PURE__ */ defineControl(UI.Avatar, 40, 40);
export const Divider = /* @__PURE__ */ defineControl(UI.Divider, 200, 24);
export const Tag = /* @__PURE__ */ defineControl(UI.Tag, 96, 32);
export const Tooltip = /* @__PURE__ */ defineControl(UI.Tooltip, 120, 36);
export const Skeleton = /* @__PURE__ */ defineControl(UI.Skeleton, 280, 92);
export const Spinner = /* @__PURE__ */ defineControl(UI.Spinner, 32, 32);
export const Breadcrumb = /* @__PURE__ */ defineControl(UI.Breadcrumb, 320, 36);
export const Steps = /* @__PURE__ */ defineControl(UI.Steps, 320, 52);
export const Tree = /* @__PURE__ */ defineControl(UI.Tree, 260, 220);
export const Stack = /* @__PURE__ */ defineControl(UI.Stack, 320, 100);
export const Splitter = /* @__PURE__ */ defineControl(UI.Splitter, 320, 180);

export const Menu = /* @__PURE__ */ defineControl(UI.Menu, 220, 240);
export const Dropdown = /* @__PURE__ */ defineControl(UI.Dropdown, 160, 40);
export const Popconfirm = /* @__PURE__ */ defineControl(UI.Popconfirm, 140, 40);
export const Popover = /* @__PURE__ */ defineControl(UI.Popover, 140, 40);
export const Card = /* @__PURE__ */ defineControl(UI.Card, 300, 160);
export const Statistic = /* @__PURE__ */ defineControl(UI.Statistic, 220, 92);
export const Empty = /* @__PURE__ */ defineControl(UI.Empty, 260, 150);
export const Result = /* @__PURE__ */ defineControl(UI.Result, 320, 200);
export const Timeline = /* @__PURE__ */ defineControl(UI.Timeline, 300, 220);
export const Descriptions = /* @__PURE__ */ defineControl(UI.Descriptions, 320, 180);
export const Calendar = /* @__PURE__ */ defineControl(UI.Calendar, 320, 320);
export const Carousel = /* @__PURE__ */ defineControl(UI.Carousel, 320, 180);
export const Drawer = /* @__PURE__ */ defineControl(UI.Drawer, 320, 400);
export const NavigationBar = /* @__PURE__ */ defineControl(UI.NavigationBar, 360, 56);
export const Transfer = /* @__PURE__ */ defineControl(UI.Transfer, 500, 300);
export const Message = /* @__PURE__ */ (() =>
  Object.assign(defineControl(UI.Message, 300, 52), { show: UI.Message.show }))();
export const WaveSlider = /* @__PURE__ */ defineControl(UI.WaveSlider, 220, 54);
export const OrbitDial = /* @__PURE__ */ defineControl(UI.OrbitDial, 160, 160);
export const FieldPad = /* @__PURE__ */ defineControl(UI.FieldPad, 260, 180);
export const LiquidGauge = /* @__PURE__ */ defineControl(UI.LiquidGauge, 160, 160);
export const SpectrumPicker = /* @__PURE__ */ defineControl(UI.SpectrumPicker, 240, 48);

// Compact, data-only variants of the composable controls. Use Grid, Dialog,
// Checkbox, RadioGroup and Collapse for slots and controlled disclosure.
export const ItemGrid = /* @__PURE__ */ defineControl(UI.Grid, 300, 140);
export const ConfirmDialog = /* @__PURE__ */ defineControl(UI.Dialog, 148, 42);
export const CheckboxMark = /* @__PURE__ */ defineControl(UI.Checkbox, 24, 24);
export const RadioButtons = /* @__PURE__ */ defineControl(UI.RadioGroup, 268, 38);
export const Disclosure = /* @__PURE__ */ defineControl(UI.Collapse, 278, 70);
