import type { PluginTheme } from "@getpaseo/plugin";

export type PluginPlatform = "ios" | "android" | "web";

export interface ThemeFontSize {
  readonly sm?: number;
  readonly base?: number;
  readonly content?: number;
  readonly code?: number;
}

export interface ThemeTypography {
  readonly fontSize?: ThemeFontSize;
  readonly fontFamily?: Partial<Record<"ui" | "mono", string>>;
}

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
  readonly sm: TypographyStyle;
  readonly base: TypographyStyle;
  readonly body: TypographyStyle;
  readonly inlineCode: TypographyStyle;
  readonly code: TypographyStyle;
  readonly mono: TypographyStyle;
  readonly monoSm: TypographyStyle;
  readonly codeSm: TypographyStyle;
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

function nonEmptyFont(value: string | undefined): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value : undefined;
}

/**
 * Derive consistent text and monospace roles from the host theme's optional `typography`
 * bag, falling back to Paseo-aligned defaults and platform-appropriate font stacks.
 *
 * Semantic hierarchy:
 * - `base` / `body`: primary reading prose (follows `host.fontSize.base`)
 * - `sm`: metadata, timestamps, eyebrows, badges (follows `host.fontSize.sm`)
 * - `code` / `mono` / `inlineCode`: commands, verbs, structured rows, code (follows `host.fontSize.code`)
 * - `monoSm` / `codeSm`: compact tabular monospace for refs, badges, and copy controls
 *
 * Pure function with zero `react-native` runtime or type imports so bare Node/esbuild tests
 * and plugins on different React Native minor versions stay completely decoupled.
 */
export function typography(theme: PluginTheme, platform: PluginPlatform = "web"): Typography {
  const extended = theme as PluginTheme & {
    readonly fontSize?: ThemeFontSize;
    readonly typography?: ThemeTypography;
  };
  // Paseo 0.23+ passes scaled sizes directly on `theme.fontSize`; keep `theme.typography?.fontSize` for legacy hosts.
  const fontSize = extended.fontSize ?? extended.typography?.fontSize;
  const fontFamily = extended.typography?.fontFamily;

  const uiFont = nonEmptyFont(fontFamily?.ui) ?? (platform === "web" ? UI_FONT_WEB : undefined);
  const monoFont = nonEmptyFont(fontFamily?.mono) ?? MONO_FONT[platform];

  const smSize = fontSize?.sm ?? 12;
  const baseSize = fontSize?.base ?? 14;
  const codeSize = fontSize?.code ?? 12;
  const monoSmSize = Math.max(10.5, smSize - 0.5);

  const makeUiText = (size: number, ratio = 1.5): TypographyStyle => ({
    fontSize: size,
    lineHeight: halfPixelLineHeight(size, ratio),
    ...(uiFont !== undefined ? { fontFamily: uiFont } : {}),
  });

  const inlineCode: TypographyStyle = {
    fontSize: codeSize,
    fontFamily: monoFont,
  };

  const base = makeUiText(baseSize, 1.5);
  const monoSm: TypographyStyle = {
    fontSize: monoSmSize,
    fontFamily: monoFont,
    lineHeight: halfPixelLineHeight(monoSmSize, 1.4),
    letterSpacing: -0.1,
    fontVariant: ["tabular-nums"],
  };

  return {
    sm: makeUiText(smSize, 1.4),
    base,
    body: { ...base },
    inlineCode,
    code: {
      ...inlineCode,
      lineHeight: halfPixelLineHeight(codeSize, 1.45),
    },
    mono: {
      fontSize: codeSize,
      fontFamily: monoFont,
      lineHeight: halfPixelLineHeight(codeSize, 1.45),
      letterSpacing: -0.15,
    },
    monoSm,
    codeSm: { ...monoSm },
  };
}
