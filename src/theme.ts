export interface Theme {
  /** Opt in to inset focus rings and elevated menus. Defaults to flat. */
  appearance?: 'flat' | 'web';
  accent: string;
  hover: string;
  text: string;
  muted: string;
  border: string;
  surface: string;
  soft: string;
  font: string;
}

export const defaultTheme: Readonly<Theme> = Object.freeze({
  accent: '#146953',
  hover: '#09503f',
  text: '#182622',
  muted: '#687a75',
  border: '#cdd9d4',
  surface: '#ffffff',
  soft: '#e4f3eb',
  font: '500 13pr system-ui, sans-serif',
});
export interface Styled {
  /** Set false for instantaneous transitions. Reduced motion always takes precedence. */
  motion?: boolean;
  /** Built-in labels default to Simplified Chinese. */
  locale?: 'zh-CN' | 'en';
  onFocusVisible?: () => void;
  theme?: Partial<Theme>;
  disabled?: boolean;
}
export function theme(props: Styled): Theme {
  return { ...defaultTheme, ...props.theme };
}
