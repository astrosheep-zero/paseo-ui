import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import type { PluginTheme } from "@getpaseo/plugin";
import {
  bgImageStyle,
  cardSpacing,
  fontWeights,
  hairlineWidth,
  hitSlop,
  isDarkTheme,
  luminance,
  mixColor,
  parseRgb,
  readableColor,
  rowSpacing,
  typography,
  withAlpha,
} from "@astrosheep/paseo-ui/theme";

const DARK_THEME: PluginTheme = {
  colors: {
    surface0: "#181B1A",
    surface1: "#1E2120",
    surface2: "#272A29",
    border: "#252B2A",
    foreground: "#fafafa",
    foregroundMuted: "#A1A5A4",
    accent: "#20744A",
    accentForeground: "#ffffff",
    statusSuccess: "#6cb17b",
    statusWarning: "#c09664",
    statusDanger: "#d8847b",
  },
};

const LIGHT_THEME: PluginTheme = {
  colors: {
    surface0: "#ffffff",
    surface1: "#fafafa",
    surface2: "#f4f4f5",
    border: "#e4e4e7",
    foreground: "#1a1a1e",
    foregroundMuted: "#71717a",
    accent: "#20744A",
    accentForeground: "#ffffff",
    statusSuccess: "#3e704a",
    statusWarning: "#7b5d39",
    statusDanger: "#9d433b",
  },
};

test("theme runtime JS has zero imports from react-native, react, marked, or @getpaseo/plugin", () => {
  const files = [
    new URL("../dist/theme/index.js", import.meta.url),
    new URL("../dist/theme/color.js", import.meta.url),
    new URL("../dist/theme/typography.js", import.meta.url),
    new URL("../dist/theme/surface.js", import.meta.url),
  ];
  const forbidden = /(?:from\s+["']|require\(\s*["'])(?:react(?:-native)?|marked|@getpaseo\/plugin)/;
  for (const fileUrl of files) {
    const content = readFileSync(fileUrl, "utf8");
    assert.doesNotMatch(content, forbidden, `unexpected runtime import in ${fileUrl.pathname}`);
  }
});

test("parseRgb handles hex, hex-alpha, rgb, rgba, and rejects invalid strings", () => {
  assert.deepEqual(parseRgb("#f0a"), [255, 0, 170]);
  assert.deepEqual(parseRgb("#181B1A"), [24, 27, 26]);
  assert.deepEqual(parseRgb("#181b1a80"), [24, 27, 26]);
  assert.deepEqual(parseRgb("rgb(12, 34, 56)"), [12, 34, 56]);
  assert.deepEqual(parseRgb("rgba(12, 34, 56, 0.45)"), [12, 34, 56]);
  assert.deepEqual(parseRgb("rgb(10 20 30 / 0.5)"), [10, 20, 30]);
  assert.equal(parseRgb(undefined), undefined);
  assert.equal(parseRgb(""), undefined);
  assert.equal(parseRgb("#12345"), undefined);
  assert.equal(parseRgb("hsl(120, 50%, 50%)"), undefined);
});

test("luminance and isDarkTheme use WCAG luminance and host tokens only", () => {
  assert.equal(luminance([0, 0, 0]), 0);
  assert.equal(luminance([255, 255, 255]), 1);
  assert.ok(luminance([128, 128, 128]) > 0.21 && luminance([128, 128, 128]) < 0.22);

  assert.equal(isDarkTheme(DARK_THEME), true);
  assert.equal(isDarkTheme(LIGHT_THEME), false);
  assert.equal(
    isDarkTheme({ colors: { ...DARK_THEME.colors, foreground: "not-a-color" } }),
    true,
  );
  assert.equal(
    isDarkTheme({ colors: { ...LIGHT_THEME.colors, foreground: "not-a-color" } }),
    false,
  );
});

test("withAlpha clamps opacity and formats hex or rgb inputs as rgba", () => {
  assert.equal(withAlpha("#20744A", 0.5), "rgba(32,116,74,0.5)");
  assert.equal(withAlpha("#0f8", -0.25), "rgba(0,255,136,0)");
  assert.equal(withAlpha("rgb(10, 20, 30)", 1.5), "rgba(10,20,30,1)");
  assert.equal(withAlpha("rgba(10, 20, 30, 0.1)", 0.4), "rgba(10,20,30,0.4)");
  assert.equal(withAlpha("transparent", 0.5), "transparent");
});

test("mixColor blends linearly from first toward second and clamps amount", () => {
  assert.equal(mixColor("#000000", "#ffffff", 0), "#000000");
  assert.equal(mixColor("#000000", "#ffffff", 1), "#ffffff");
  assert.equal(mixColor("#000000", "#ffffff", 0.5), "#808080");
  assert.equal(mixColor("#102030", "#304050", -1), "#102030");
  assert.equal(mixColor("#102030", "#304050", 2), "#304050");
  assert.equal(mixColor("invalid", "#ffffff", 0.5), "invalid");
});

test("readableColor preserves compliant colors and steps pale tokens toward foreground", () => {
  assert.equal(readableColor("#1a1a1e", LIGHT_THEME.colors), "#1a1a1e");

  const fixed = readableColor("#f1d9a4", LIGHT_THEME.colors, 4.5);
  assert.notEqual(fixed, "#f1d9a4");
  const surfaceLum = luminance(parseRgb(LIGHT_THEME.colors.surface0)!);
  const fixedLum = luminance(parseRgb(fixed)!);
  const ratio = (Math.max(surfaceLum, fixedLum) + 0.05) / (Math.min(surfaceLum, fixedLum) + 0.05);
  assert.ok(ratio >= 4.5, `expected contrast >= 4.5, got ${ratio}`);
});

test("typography respects platform defaults, unified font stacks, half-pixel lineHeight, and host overrides", () => {
  const iosType = typography(DARK_THEME, "ios");
  assert.equal(iosType.sm.fontSize, 12);
  assert.equal(iosType.sm.lineHeight, 17);
  assert.equal("fontFamily" in iosType.sm, false);
  assert.equal(iosType.base.fontSize, 14);
  assert.equal(iosType.base.lineHeight, 21);
  assert.equal(iosType.body.fontSize, 14);
  assert.equal(iosType.body.lineHeight, 21);
  assert.equal(iosType.inlineCode.fontSize, 12);
  assert.equal(iosType.inlineCode.fontFamily, "Menlo");
  assert.equal("borderRadius" in iosType.inlineCode, false);
  assert.equal(iosType.code.lineHeight, 17.5);
  assert.equal(iosType.mono.fontFamily, "Menlo");
  assert.equal(iosType.mono.fontSize, 12);
  assert.equal(iosType.mono.letterSpacing, -0.15);
  assert.equal(iosType.monoSm.fontFamily, "Menlo");
  assert.equal(iosType.monoSm.fontSize, 11.5);
  assert.equal(iosType.monoSm.lineHeight, 16);
  assert.deepEqual(iosType.monoSm.fontVariant, ["tabular-nums"]);
  assert.deepEqual(iosType.codeSm, iosType.monoSm);

  assert.equal(typography(DARK_THEME, "android").inlineCode.fontFamily, "monospace");
  assert.equal("fontFamily" in typography(DARK_THEME, "android").base, false);

  const webType = typography(DARK_THEME, "web");
  assert.equal(
    webType.base.fontFamily,
    '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Hiragino Sans", "PingFang SC", sans-serif',
  );
  assert.equal(
    webType.inlineCode.fontFamily,
    '"SF Mono", SFMono-Regular, Menlo, ui-monospace, Consolas, monospace',
  );
  // Default platform when omitted is web.
  assert.equal(typography(DARK_THEME).inlineCode.fontFamily, webType.inlineCode.fontFamily);

  // Paseo 0.23+ top-level theme.fontSize (scaled by Appearance settings) takes precedence.
  const scaled = typography({
    ...DARK_THEME,
    fontSize: { sm: 13, base: 16, content: 17, code: 14 },
  } as PluginTheme, "web");
  assert.equal(scaled.sm.fontSize, 13);
  assert.equal(scaled.sm.lineHeight, 18);
  assert.equal(scaled.base.fontSize, 16);
  assert.equal(scaled.base.lineHeight, 24);
  assert.equal(scaled.body.fontSize, 16);
  assert.equal(scaled.code.fontSize, 14);
  assert.equal(scaled.mono.fontSize, 14);
  assert.equal(scaled.monoSm.fontSize, 12.5);

  // Legacy host typography override still works when top-level fontSize is absent.
  const themed = {
    ...DARK_THEME,
    typography: {
      fontSize: { sm: 11, base: 13, code: 11 },
      fontFamily: { ui: "Inter", mono: "JetBrains Mono" },
    },
  };
  const custom = typography(themed, "web");
  assert.equal(custom.sm.fontSize, 11);
  assert.equal(custom.sm.lineHeight, 15.5);
  assert.equal(custom.base.fontSize, 13);
  assert.equal(custom.base.lineHeight, 19.5);
  assert.equal(custom.body.fontSize, 13);
  assert.equal(custom.body.lineHeight, 19.5);
  assert.equal(custom.base.fontFamily, "Inter");
  assert.equal(custom.inlineCode.fontSize, 11);
  assert.equal(custom.inlineCode.fontFamily, "JetBrains Mono");
  assert.equal(custom.code.lineHeight, 16);
  assert.equal(custom.mono.fontSize, 11);
  assert.equal(custom.mono.fontFamily, "JetBrains Mono");
  assert.equal(custom.monoSm.fontSize, 10.5);

  // Weight, hairline, hitSlop & card spacing constants.
  assert.deepEqual(fontWeights, { regular: "400", medium: "500", semibold: "600" });
  assert.equal(hairlineWidth, 0.5);
  assert.deepEqual(hitSlop, { top: 8, bottom: 8, left: 6, right: 6 });
  assert.deepEqual(cardSpacing, {
    paddingHorizontal: 12,
    paddingVertical: 9,
    compactPaddingVertical: 8,
    gap: 6,
    marginBottom: 8,
  });
  assert.deepEqual(rowSpacing, { marginBottom: 4 });
});

test("bgImageStyle emits web backgroundImage/Size and strips url() on native Fabric", () => {
  const layers = [
    { image: "linear-gradient(180deg, rgba(255,255,255,0.2), rgba(255,255,255,0))" },
    { image: "url(data:image/png;base64,AAAA)", size: "64px 64px" },
  ];

  const web = bgImageStyle("web", layers) as Record<string, unknown>;
  assert.equal(
    web.backgroundImage,
    "linear-gradient(180deg, rgba(255,255,255,0.2), rgba(255,255,255,0)), url(data:image/png;base64,AAAA)",
  );
  assert.equal(web.backgroundSize, "100% 100%, 64px 64px");
  assert.equal("experimental_backgroundImage" in web, false);

  const ios = bgImageStyle("ios", layers) as Record<string, unknown>;
  assert.equal(
    ios.experimental_backgroundImage,
    "linear-gradient(180deg, rgba(255,255,255,0.2), rgba(255,255,255,0))",
  );
  assert.equal("backgroundImage" in ios, false);

  const androidUrlOnly = bgImageStyle("android", [
    { image: "URL(data:image/png;base64,BBBB)", size: "80px 80px" },
  ]) as Record<string, unknown>;
  assert.deepEqual(androidUrlOnly, {});
});
