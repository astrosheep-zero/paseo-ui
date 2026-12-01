import type { PluginTheme } from "@getpaseo/plugin";
import { Platform, type TextStyle } from "react-native";

export type PluginPlatform = "ios" | "android" | "web";

export interface ThemeTypography {
  readonly fontSize?: Partial<Record<"sm" | "base" | "code", number>>;
  readonly fontFamily?: Partial<Record<"ui" | "mono", string>>;
}

export interface Typography {
  readonly sm: TextStyle;
  readonly base: TextStyle;
  readonly body: TextStyle;
  readonly inlineCode: TextStyle;
  readonly code: TextStyle;
  readonly monoSm: TextStyle;
}

const MONO_FONT: Record<PluginPlatform, string> = {
  ios: "Menlo",
  android: "monospace",
  web: "ui-monospace, Menlo, monospace",
};

function defaultPlatform(): PluginPlatform {
  if (Platform.OS === "ios" || Platform.OS === "android") return Platform.OS;
  return "web";
}

function halfPixelLineHeight(size: number, ratio: number): number {
  return Math.round(size * ratio * 2) / 2;
}

function nonEmptyFont(value: string | undefined): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value : undefined;
}

/**
 * Derive consistent text and monospace roles from the host theme's optional `typography`
 * bag, falling back to Paseo-aligned defaults and platform-appropriate monospace stacks.
 */
export function typography(theme: PluginTheme, platform?: PluginPlatform): Typography {
  const resolvedPlatform = platform ?? defaultPlatform();
  const host = (theme as PluginTheme & { readonly typography?: ThemeTypography }).typography;
  const fontSize = host?.fontSize;
  const fontFamily = host?.fontFamily;

  const uiFont = nonEmptyFont(fontFamily?.ui);
  const monoFont = nonEmptyFont(fontFamily?.mono) ?? MONO_FONT[resolvedPlatform];

  const smSize = fontSize?.sm ?? 11.5;
  const baseSize = fontSize?.base ?? 13;
  const codeSize = fontSize?.code ?? 13;
  const monoSmSize = Math.max(10.5, smSize - 0.5);

  const makeUiText = (size: number): TextStyle => ({
    fontSize: size,
    lineHeight: halfPixelLineHeight(size, 1.5),
    ...(uiFont !== undefined ? { fontFamily: uiFont } : {}),
  });

  const inlineCode: TextStyle = {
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
    monoSm: {
      fontSize: monoSmSize,
      fontFamily: monoFont,
      lineHeight: halfPixelLineHeight(monoSmSize, 1.4),
    },
  };
}
