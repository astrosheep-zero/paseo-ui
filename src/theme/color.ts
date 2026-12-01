import type { PluginTheme } from "@getpaseo/plugin";

export type Rgb = readonly [number, number, number];

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Parse `#RGB`, `#RRGGBB`, `#RRGGBBAA`, `rgb(...)`, or `rgba(...)` into `[r, g, b]`.
 */
export function parseRgb(color: string | undefined): Rgb | undefined {
  if (!color) return undefined;
  const trimmed = color.trim();
  const hexMatch = /^#([\da-f]{3}|[\da-f]{6}|[\da-f]{8})$/i.exec(trimmed);
  if (hexMatch) {
    const hex = hexMatch[1]!;
    const full = hex.length === 3 ? [...hex].map((ch) => ch + ch).join("") : hex.slice(0, 6);
    return [
      Number.parseInt(full.slice(0, 2), 16),
      Number.parseInt(full.slice(2, 4), 16),
      Number.parseInt(full.slice(4, 6), 16),
    ];
  }
  const rgbMatch = /^rgba?\(\s*([+-]?\d+(?:\.\d+)?)\s*(?:,|\s)\s*([+-]?\d+(?:\.\d+)?)\s*(?:,|\s)\s*([+-]?\d+(?:\.\d+)?)(?:\s*(?:,|\/)\s*[+-]?\d*(?:\.\d+)?%?)?\s*\)$/i.exec(trimmed);
  if (!rgbMatch) return undefined;
  const r = Number(rgbMatch[1]);
  const g = Number(rgbMatch[2]);
  const b = Number(rgbMatch[3]);
  if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) return undefined;
  return [clamp(r, 0, 255), clamp(g, 0, 255), clamp(b, 0, 255)];
}

/**
 * WCAG 2.x relative luminance in `[0, 1]`.
 */
export function luminance(rgb: Rgb): number {
  const linear = (channel: number): number => {
    const s = clamp(channel, 0, 255) / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return linear(rgb[0]) * 0.2126 + linear(rgb[1]) * 0.7152 + linear(rgb[2]) * 0.0722;
}

function contrastRatio(first: Rgb, second: Rgb): number {
  const a = luminance(first);
  const b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/**
 * Determine dark vs light appearance from host theme tokens only, never OS appearance.
 */
export function isDarkTheme(theme: Pick<PluginTheme, "colors">): boolean {
  const surface = parseRgb(theme.colors.surface0);
  if (!surface) return false;
  const foreground = parseRgb(theme.colors.foreground);
  if (foreground) return luminance(foreground) > luminance(surface);
  return luminance(surface) < 0.2;
}

/**
 * Apply clamped `[0, 1]` opacity to any hex or rgb/rgba color, returning `rgba(r,g,b,a)`.
 */
export function withAlpha(color: string, opacity: number): string {
  const parsed = parseRgb(color);
  if (!parsed) return color;
  const alpha = Number.isFinite(opacity) ? clamp(opacity, 0, 1) : 1;
  const formattedAlpha = Number(alpha.toFixed(4));
  return `rgba(${Math.round(parsed[0])},${Math.round(parsed[1])},${Math.round(parsed[2])},${formattedAlpha})`;
}

/**
 * Linear RGB blend from `first` (`amount = 0`) toward `second` (`amount = 1`), returning `#rrggbb`.
 */
export function mixColor(first: string, second: string, amount: number): string {
  const a = parseRgb(first);
  const b = parseRgb(second);
  if (!a || !b) return first;
  const t = Number.isFinite(amount) ? clamp(amount, 0, 1) : 0;
  const channel = (index: 0 | 1 | 2): string =>
    Math.round(clamp(a[index] + (b[index] - a[index]) * t, 0, 255))
      .toString(16)
      .padStart(2, "0");
  return `#${channel(0)}${channel(1)}${channel(2)}`;
}

/**
 * Preserve hue while stepping toward `colors.foreground` until WCAG contrast against
 * `colors.surface0` reaches `targetContrast` (default `4.5`).
 */
export function readableColor(
  color: string,
  colors: Pick<PluginTheme["colors"], "surface0" | "foreground">,
  targetContrast = 4.5,
): string {
  const surface = parseRgb(colors.surface0);
  const initial = parseRgb(color);
  if (!surface || !initial) return color;
  if (contrastRatio(initial, surface) >= targetContrast) return color;
  if (!parseRgb(colors.foreground)) return color;
  for (let step = 1; step <= 20; step++) {
    const candidate = mixColor(color, colors.foreground, step / 20);
    const parsed = parseRgb(candidate);
    if (parsed && contrastRatio(parsed, surface) >= targetContrast) {
      return candidate;
    }
  }
  return colors.foreground;
}
