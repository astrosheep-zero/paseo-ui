import type { PluginTheme } from "@getpaseo/plugin";

export type PluginPlatform = "ios" | "android" | "web";

export interface ThemeTypography {
  readonly fontSize?: Partial<Record<"sm" | "base" | "code", number>>;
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
 * Pure function with zero `react-native` runtime or type imports so bare Node/esbuild tests
 * and plugins on different React Native minor versions stay completely decoupled.
 */
export function typography(theme: PluginTheme, platform: PluginPlatform = "web"): Typography {
  const host = (theme as PluginTheme & { readonly typography?: ThemeTypography }).typography;
  const fontSize = host?.fontSize;
  const fontFamily = host?.fontFamily;

  const uiFont = nonEmptyFont(fontFamily?.ui) ?? (platform === "web" ? UI_FONT_WEB : undefined);
  const monoFont = nonEmptyFont(fontFamily?.mono) ?? MONO_FONT[platform];

  const smSize = fontSize?.sm ?? 11.5;
  const baseSize = fontSize?.base ?? 13;
  const codeSize = fontSize?.code ?? 13;

  const makeUiText = (size: number): TypographyStyle => ({
    fontSize: size,
    lineHeight: halfPixelLineHeight(size, 1.5),
    ...(uiFont !== undefined ? { fontFamily: uiFont } : {}),
  });

  const inlineCode: TypographyStyle = {
    fontSize: codeSize,
    fontFamily: monoFont,
  };

  return {
    sm: makeUiText(smSize),
    base: makeUiText(baseSize),
    body: makeUiText(codeSize),
    inlineCode,
    code: {
      ...inlineCode,
      lineHeight: halfPixelLineHeight(codeSize, 1.4),
    },
    mono: {
      fontSize: baseSize,
      fontFamily: monoFont,
      lineHeight: halfPixelLineHeight(baseSize, 1.4),
      letterSpacing: -0.15,
    },
    monoSm: {
      fontSize: smSize,
      fontFamily: monoFont,
      lineHeight: halfPixelLineHeight(smSize, 1.4),
      letterSpacing: -0.1,
      fontVariant: ["tabular-nums"],
    },
  };
}
