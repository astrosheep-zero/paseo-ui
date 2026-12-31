import type { PluginTheme } from "@getpaseo/plugin";

export type PluginPlatform = "ios" | "android" | "web";

/** Matches Paseo 0.23+ `PluginFontSizes` (scaled by Settings > Appearance). */
export interface ThemeFontSize {
  readonly sm?: number;
  readonly base?: number;
  readonly lg?: number;
  readonly xl?: number;
  readonly "2xl"?: number;
  readonly "3xl"?: number;
  readonly "4xl"?: number;
  readonly content?: number;
  readonly code?: number;
}

export type FontSizeScale = Required<ThemeFontSize>;

export const DEFAULT_FONT_SIZES: FontSizeScale = {
  sm: 12,
  base: 14,
  lg: 16,
  xl: 18,
  "2xl": 20,
  "3xl": 22,
  "4xl": 26,
  content: 15,
  code: 12,
};

/**
 * Narrow structural text style returned by `typography()`. Assignable to React Native's
 * `TextStyle` across RN versions without coupling consumers to a single `react-native` install.
 */
export interface TypographyStyle {
  fontSize: number;
  lineHeight?: number;
  fontFamily?: string;
  letterSpacing?: number;
  fontVariant?: ("tabular-nums")[];
}

export interface Typography {
  readonly fontSize: FontSizeScale;
  readonly sm: TypographyStyle;
  readonly base: TypographyStyle;
  readonly lg: TypographyStyle;
  readonly xl: TypographyStyle;
  readonly "2xl": TypographyStyle;
  readonly "3xl": TypographyStyle;
  readonly "4xl": TypographyStyle;
  readonly content: TypographyStyle;
  readonly inlineCode: TypographyStyle;
  readonly code: TypographyStyle;
  readonly mono: TypographyStyle;
  readonly monoSm: TypographyStyle;
}

export const fontWeights = {
  regular: "400",
  medium: "500",
  semibold: "600",
} as const;

export const cardSpacing = {
  paddingHorizontal: 12,
  paddingVertical: 9,
  compactPaddingVertical: 8,
  gap: 6,
  /** Bottom spacing below boxed timeline cards (Paseo 0.23+ sets gapBelow=0 between work items). */
  marginBottom: 8,
} as const;

/** Bottom spacing below compact row-style timeline items (matches Paseo ExpandableBadge). */
export const rowSpacing = {
  marginBottom: 4,
} as const;

export const hairlineWidth = 0.5;

export const hitSlop = {
  top: 8,
  bottom: 8,
  left: 6,
  right: 6,
} as const;

const UI_FONT_WEB =
  '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Hiragino Sans", "PingFang SC", sans-serif';

const MONO_FONT: Record<PluginPlatform, string> = {
  ios: "Menlo",
  android: "monospace",
  web: '"SF Mono", SFMono-Regular, Menlo, ui-monospace, Consolas, monospace',
};

function halfPixelLineHeight(size: number, ratio: number): number {
  return Math.round(size * ratio * 2) / 2;
}

/** Resolve all Paseo `PluginFontSizes` from `theme.fontSize` with Paseo default fallbacks. */
export function fontSizes(theme: PluginTheme): FontSizeScale {
  const host = (theme as PluginTheme & { readonly fontSize?: ThemeFontSize }).fontSize;
  return {
    sm: host?.sm ?? DEFAULT_FONT_SIZES.sm,
    base: host?.base ?? DEFAULT_FONT_SIZES.base,
    lg: host?.lg ?? DEFAULT_FONT_SIZES.lg,
    xl: host?.xl ?? DEFAULT_FONT_SIZES.xl,
    "2xl": host?.["2xl"] ?? DEFAULT_FONT_SIZES["2xl"],
    "3xl": host?.["3xl"] ?? DEFAULT_FONT_SIZES["3xl"],
    "4xl": host?.["4xl"] ?? DEFAULT_FONT_SIZES["4xl"],
    content: host?.content ?? DEFAULT_FONT_SIZES.content,
    code: host?.code ?? DEFAULT_FONT_SIZES.code,
  };
}

/**
 * Derive ready-to-spread text and monospace styles for every Paseo `PluginFontSizes` tier.
 * Pure function with zero `react-native` runtime or type imports.
 */
export function typography(theme: PluginTheme, platform: PluginPlatform = "web"): Typography {
  const sizes = fontSizes(theme);
  const uiFont = platform === "web" ? UI_FONT_WEB : undefined;
  const monoFont = MONO_FONT[platform];
  const monoSmSize = Math.max(10.5, sizes.sm - 0.5);

  const makeUiText = (size: number, ratio: number): TypographyStyle => ({
    fontSize: size,
    lineHeight: halfPixelLineHeight(size, ratio),
    ...(uiFont !== undefined ? { fontFamily: uiFont } : {}),
  });

  const inlineCode: TypographyStyle = {
    fontSize: sizes.code,
    fontFamily: monoFont,
  };

  return {
    fontSize: sizes,
    sm: makeUiText(sizes.sm, 1.4),
    base: makeUiText(sizes.base, 1.5),
    lg: makeUiText(sizes.lg, 1.45),
    xl: makeUiText(sizes.xl, 1.4),
    "2xl": makeUiText(sizes["2xl"], 1.35),
    "3xl": makeUiText(sizes["3xl"], 1.3),
    "4xl": makeUiText(sizes["4xl"], 1.25),
    content: makeUiText(sizes.content, 1.5),
    inlineCode,
    code: {
      ...inlineCode,
      lineHeight: halfPixelLineHeight(sizes.code, 1.45),
    },
    mono: {
      fontSize: sizes.code,
      fontFamily: monoFont,
      lineHeight: halfPixelLineHeight(sizes.code, 1.45),
      letterSpacing: -0.15,
    },
    monoSm: {
      fontSize: monoSmSize,
      fontFamily: monoFont,
      lineHeight: halfPixelLineHeight(monoSmSize, 1.4),
      letterSpacing: -0.1,
      fontVariant: ["tabular-nums"],
    },
  };
}
