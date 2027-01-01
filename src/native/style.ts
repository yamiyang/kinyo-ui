import { brushMeasure, layoutText } from 'motmot-text';
import type { Style, ControlMetrics } from 'motmot/runtime';
import { defaultTheme } from '../theme';
import type { ButtonProps, InputProps, TypographyProps } from '../layers';

// Explicit sides replace the corresponding defaults. Layout has already
// added explicit padding, so only missing sides contribute to intrinsic size.
function buttonInsets(s: Readonly<Style>) {
  const l = s.paddingLeft ?? s.padding,
    r = s.paddingRight ?? s.padding;
  const t = s.paddingTop ?? s.padding,
    b = s.paddingBottom ?? s.padding;
  return {
    left: l ?? 16,
    right: r ?? 16,
    top: t ?? 12,
    bottom: b ?? 12,
    defaultX: (l === undefined ? 16 : 0) + (r === undefined ? 16 : 0),
    defaultY: (t === undefined ? 12 : 0) + (b === undefined ? 12 : 0),
    customX: l !== undefined || r !== undefined,
  };
}
function controlFont(props: Pick<ButtonProps, 'theme'>, s: Readonly<Style>) {
  const base = props.theme?.font ?? defaultTheme.font;
  if (!s.fontSize && !s.fontFamily && !s.fontStyle && !s.fontWeight) return base;
  const m = /^(?:(normal|italic) )?(?:(\d+|bold|normal) )?([\d.]+)(pr|px) (.+)$/.exec(base);
  return [
    s.fontStyle ?? m?.[1],
    s.fontWeight ?? m?.[2] ?? 500,
    s.fontSize ? s.fontSize + 'pr' : (m?.[3] ?? '13') + (m?.[4] ?? 'pr'),
    s.fontFamily ?? m?.[5] ?? 'system-ui, sans-serif',
  ]
    .filter(Boolean)
    .join(' ');
}
export function buttonStyle(props: ButtonProps, s: Readonly<Style>): ButtonProps {
  return {
    ...props,
    theme: { ...props.theme, font: controlFont(props, s) },
    face: {
      ...buttonInsets(s),
      color: s.color,
      fill: s.backgroundColor,
      radius: s.borderRadius,
      border: s.borderColor,
      align: s.textAlign,
    },
  };
}

// The same insets feed wrapping, pointer hit testing, selection and the IME caret.
export function editorStyle(props: InputProps, s: Readonly<Style>): InputProps {
  const left = s.paddingLeft ?? s.padding,
    right = s.paddingRight ?? s.padding;
  const top = s.paddingTop ?? s.padding,
    bottom = s.paddingBottom ?? s.padding;
  return {
    ...props,
    theme: {
      ...props.theme,
      font: controlFont(props, s),
      ...(s.color !== undefined && { text: s.color }),
      ...(s.backgroundColor !== undefined && { surface: s.backgroundColor }),
      ...(s.borderColor !== undefined && { border: s.borderColor }),
    },
    insets: { left: left ?? 13, right: right ?? 13, top: top ?? 9, bottom: bottom ?? 9 },
  };
}

export function measureButton(props: ButtonProps, { style, brush, pixelRatio }: ControlMetrics) {
  const measure = brushMeasure(brush, pixelRatio, controlFont(props, style));
  const pad = buttonInsets(style);
  const line = style.lineHeight ?? (style.fontSize ? Math.ceil(style.fontSize * 1.25) : 16);
  return () => ({ width: Math.ceil(measure(props.text)) + pad.defaultX, height: line + pad.defaultY });
}

export function measureEditor(multiline: boolean) {
  return (_: InputProps, { style }: ControlMetrics) => {
    const horizontal = [style.paddingLeft, style.paddingRight].filter(
      (side) => (side ?? style.padding) === undefined
    ).length;
    const vertical = [style.paddingTop, style.paddingBottom].filter(
      (side) => (side ?? style.padding) === undefined
    ).length;
    return () => ({ width: 154 + 13 * horizontal, height: (multiline ? 64 : 22) + 9 * vertical });
  };
}

export function typographyStyle(props: TypographyProps, css: Readonly<Style>): TypographyProps {
  return {
    ...props,
    font: props.font ?? controlFont(props, css),
    lineHeight: css.lineHeight ?? props.lineHeight ?? 22,
    color: css.color ?? props.color,
    align: css.textAlign ?? props.align,
  };
}

export function measureTypography(props: TypographyProps, { brush, pixelRatio, style }: ControlMetrics) {
  const { font, lineHeight = 22, text, maxLines = Infinity } = typographyStyle(props, style);
  const measure = brushMeasure(brush, pixelRatio, font!);
  return (width: number) => {
    const block = maxLines === 1 ? undefined : layoutText(text, { width, lineHeight, measure });
    return {
      width: Math.ceil((block?.width ?? measure(text)) * pixelRatio) / pixelRatio,
      height: Math.min(maxLines, block?.lines.length ?? 1) * lineHeight,
    };
  };
}
