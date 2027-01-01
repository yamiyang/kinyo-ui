// Application code and the motmot facade share one set of definitions.
export * from './native';
export * from './theme';
export type { ActionProps as ButtonProps, EditorProps as InputProps } from './native';
export type { ChoiceProps, Option, MultiSelectProps } from './choice';
export type { NumericProps } from './values';
export type { ToggleProps } from './controls';
export type { ImageProps, MediaFit } from './image';
export type { VideoProps } from './video';
export type { Cell } from './layout';

// The standalone packages ship CommonJS. Explicit re-exports keep the
// browser entry statically analyzable without pulling in every control.
export {
  layout,
  type Align,
  type Alignment,
  type Justify,
  type LayoutBox,
  type LayoutNode,
  type LayoutStyle,
  type Length,
} from 'motmot-layout';
export {
  brushLabel,
  brushMeasure,
  clearMetrics,
  drawParagraph,
  drawRuns,
  drawText,
  ellipsize,
  graphemes,
  layoutText,
  metrics,
  type LayoutOptions,
  type Measure,
  type TextLine,
  type TextRun,
} from 'motmot-text';
