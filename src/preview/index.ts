import { existsSync, readdirSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { PluginTheme } from "@getpaseo/plugin";
import type { ThemeTypography } from "../theme/index.js";

export type PreviewAppearance = "dark" | "light";

export interface PreviewTheme extends PluginTheme {
  readonly typography: {
    readonly fontSize: {
      readonly sm: number;
      readonly base: number;
      readonly code: number;
    };
    readonly fontFamily: {
      readonly ui: string;
      readonly mono: string;
    };
  } & ThemeTypography;
}

const DEFAULT_PREVIEW_TYPOGRAPHY: PreviewTheme["typography"] = {
  fontSize: {
    sm: 12,
    base: 14,
    code: 12,
  },
  fontFamily: {
    ui: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    mono: "SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
  },
};

/**
 * Exact default Paseo dark and light `PluginTheme` tokens and typography stacks
 * (matching Paseo's `paseoDarkColors` and `lightSemanticColors`).
 */
export const PASEO_PREVIEW_THEMES: Readonly<Record<PreviewAppearance, PreviewTheme>> = {
  dark: {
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
    typography: DEFAULT_PREVIEW_TYPOGRAPHY,
  },
  light: {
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
    typography: DEFAULT_PREVIEW_TYPOGRAPHY,
  },
};

export interface PaseoPreviewShot {
  readonly name: string;
  readonly theme: PreviewAppearance;
  readonly width: number;
  readonly height?: number;
  readonly compact?: boolean;
  readonly deviceScaleFactor?: number;
}

export interface PaseoPreviewOptions {
  /** Directory used to resolve fixture imports (typically the plugin root). */
  readonly resolveDir: string;
  /** Output directory where bundled JS, HTML, and rendered PNGs are written. */
  readonly outDir: string;
  /** Inline TSX/TS fixture source to bundle (mutually exclusive with `entryFile`). */
  readonly fixtureSource?: string;
  /** Path to a TSX/TS fixture entry file (mutually exclusive with `fixtureSource`). */
  readonly entryFile?: string;
  /** Shots to capture (defaults to dark-desktop, light-desktop, dark-ios-compact). */
  readonly shots?: readonly PaseoPreviewShot[];
  /** Delay in milliseconds after load before taking each screenshot (default 250). */
  readonly settleMs?: number;
  /** Explicit Chromium executable path; falls back to cached Playwright Chromium. */
  readonly executablePath?: string;
  /** Additional esbuild aliases merged over `react-native -> react-native-web`. */
  readonly alias?: Readonly<Record<string, string>>;
}

export interface PaseoPreviewArtifact {
  readonly name: string;
  readonly theme: PreviewAppearance;
  readonly width: number;
  readonly htmlPath: string;
  readonly pngPath: string;
}

export interface PaseoPreviewResult {
  readonly outDir: string;
  readonly bundlePath: string;
  readonly artifacts: readonly PaseoPreviewArtifact[];
}

const DEFAULT_SHOTS: readonly PaseoPreviewShot[] = [
  { name: "dark-desktop", theme: "dark", width: 920, compact: false },
  { name: "light-desktop", theme: "light", width: 920, compact: false },
  { name: "dark-ios-compact", theme: "dark", width: 390, compact: true },
];

const DEFAULT_SDK_STUB = `
import React from "react";
export { ScrollView, FlatList, TextInput } from "react-native-web";
export function Icon({ name, size = 12, color = "currentColor" }) {
  const svgProps = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: color,
    strokeWidth: "2",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "data-icon": name,
    style: { display: "inline-block", flexShrink: 0, verticalAlign: "middle" },
  };
  if (name === "ChevronUp") {
    return React.createElement("svg", svgProps, React.createElement("polyline", { points: "18 15 12 9 6 15" }));
  }
  if (name === "ChevronDown") {
    return React.createElement("svg", svgProps, React.createElement("polyline", { points: "6 9 12 15 18 9" }));
  }
  if (name === "ChevronRight") {
    return React.createElement("svg", svgProps, React.createElement("polyline", { points: "9 18 15 12 9 6" }));
  }
  if (name === "Check") {
    return React.createElement("svg", svgProps, React.createElement("polyline", { points: "20 6 9 17 4 12" }));
  }
  if (name === "Copy") {
    return React.createElement(
      "svg",
      svgProps,
      React.createElement("rect", { x: "9", y: "9", width: "13", height: "13", rx: "2", ry: "2" }),
      React.createElement("path", { d: "M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" }),
    );
  }
  return React.createElement("svg", svgProps, React.createElement("circle", { cx: "12", cy: "12", r: "4" }));
}
export function useToast() {
  return { show() {}, error() {} };
}
export async function copyText() {}
export function Markdown({ children }) {
  return React.createElement("div", { style: { whiteSpace: "pre-wrap" } }, children);
}
export function Modal() { return null; }
Modal.Content = function ModalContent() { return null; };
`;

async function dynamicImport<T>(
  specifier: string,
  resolveDir: string,
  installHint: string,
): Promise<T> {
  try {
    const req = createRequire(join(resolveDir, "package.json"));
    const resolved = req.resolve(specifier);
    const mod = (await import(pathToFileURL(resolved).href)) as Record<string, unknown>;
    return (mod.default && typeof mod.default === "object" ? { ...mod.default, ...mod } : mod) as T;
  } catch {
    try {
      return (await import(specifier)) as T;
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new Error(
        `@astrosheep/paseo-ui/preview requires optional dev dependency "${specifier}" (${installHint}): ${detail}`,
      );
    }
  }
}

function findCachedChromium(): string | undefined {
  const cacheRoot = join(homedir(), "Library", "Caches", "ms-playwright");
  if (!existsSync(cacheRoot)) return undefined;
  const entries = readdirSync(cacheRoot)
    .filter((entry) => entry.startsWith("chromium-"))
    .sort()
    .reverse();
  for (const entry of entries) {
    const candidates = [
      join(
        cacheRoot,
        entry,
        "chrome-mac-arm64",
        "Google Chrome for Testing.app",
        "Contents",
        "MacOS",
        "Google Chrome for Testing",
      ),
      join(
        cacheRoot,
        entry,
        "chrome-mac",
        "Chromium.app",
        "Contents",
        "MacOS",
        "Chromium",
      ),
    ];
    for (const candidate of candidates) {
      if (existsSync(candidate)) return candidate;
    }
  }
  return undefined;
}

/**
 * Node-only visual preview runner: bundles a plugin TSX fixture against `react-native-web`
 * with dynamically imported `esbuild`, then renders dark/light/compact PNGs via `playwright-core`.
 */
export async function renderPaseoPreview(
  options: PaseoPreviewOptions,
): Promise<PaseoPreviewResult> {
  if (!options.fixtureSource && !options.entryFile) {
    throw new Error("renderPaseoPreview requires either fixtureSource or entryFile");
  }
  if (options.fixtureSource && options.entryFile) {
    throw new Error("renderPaseoPreview accepts either fixtureSource or entryFile, not both");
  }

  const resolveDir = resolve(options.resolveDir);
  const outDir = resolve(options.outDir);

  const esbuild = await dynamicImport<{
    build: (config: Record<string, unknown>) => Promise<unknown>;
  }>("esbuild", resolveDir, "install esbuild as a devDependency in your plugin");

  const playwright = await dynamicImport<{
    chromium: {
      launch: (config?: Record<string, unknown>) => Promise<{
        newPage: (config: Record<string, unknown>) => Promise<{
          goto: (url: string) => Promise<void>;
          waitForTimeout: (ms: number) => Promise<void>;
          screenshot: (config: Record<string, unknown>) => Promise<void>;
          close: () => Promise<void>;
        }>;
        close: () => Promise<void>;
      }>;
    };
  }>("playwright-core", resolveDir, "install playwright-core as a devDependency in your plugin");

  await mkdir(outDir, { recursive: true });

  const bundlePath = join(outDir, "preview.bundle.js");
  await esbuild.build({
    absWorkingDir: resolveDir,
    ...(options.entryFile
      ? { entryPoints: [resolve(options.entryFile)] }
      : {
          stdin: {
            contents: options.fixtureSource!,
            loader: "tsx",
            resolveDir,
          },
        }),
    outfile: bundlePath,
    bundle: true,
    platform: "browser",
    format: "iife",
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    alias: {
      "react-native": "react-native-web",
      ...(options.alias ?? {}),
    },
    plugins: [
      {
        name: "paseo-preview-host",
        setup(buildContext: {
          onResolve: (
            opts: { filter: RegExp },
            cb: (args: { path: string }) => { path: string; namespace: string },
          ) => void;
          onLoad: (
            opts: { filter: RegExp; namespace: string },
            cb: () => { loader: string; resolveDir: string; contents: string },
          ) => void;
        }) {
          buildContext.onResolve(
            { filter: /^@getpaseo\/plugin\/client(?:\/(?:ui|react-native))?$/ },
            (args) => ({ path: args.path, namespace: "paseo-preview-sdk" }),
          );
          buildContext.onLoad({ filter: /.*/, namespace: "paseo-preview-sdk" }, () => ({
            loader: "js",
            resolveDir,
            contents: DEFAULT_SDK_STUB,
          }));
        },
      },
    ],
  });

  const shots = options.shots ?? DEFAULT_SHOTS;
  const settleMs = options.settleMs ?? 250;
  const executablePath = options.executablePath ?? findCachedChromium();
  const browser = await playwright.chromium.launch(
    executablePath !== undefined ? { executablePath } : {},
  );

  const artifacts: PaseoPreviewArtifact[] = [];
  try {
    for (const shot of shots) {
      const themeObj = PASEO_PREVIEW_THEMES[shot.theme];
      const htmlPath = join(outDir, `${shot.name}.html`);
      const pngPath = join(outDir, `${shot.name}.png`);
      const compact = shot.compact ?? shot.width <= 480;
      const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>html,body{margin:0;padding:0;background:${themeObj.colors.surface0};color:${themeObj.colors.foreground};}</style>
</head>
<body>
<div id="root"></div>
<script>
window.__PASEO_PREVIEW__ = ${JSON.stringify({
        name: shot.name,
        appearance: shot.theme,
        theme: themeObj,
        layout: { compact, platform: "web" },
      })};
history.replaceState(null, "", "?theme=${encodeURIComponent(shot.theme)}&compact=${compact ? "1" : "0"}");
</script>
<script src="./preview.bundle.js"></script>
</body>
</html>`;
      await writeFile(htmlPath, html, "utf8");

      const page = await browser.newPage({
        viewport: { width: shot.width, height: shot.height ?? 800 },
        deviceScaleFactor: shot.deviceScaleFactor ?? 2,
      });
      try {
        await page.goto(pathToFileURL(htmlPath).href);
        await page.waitForTimeout(settleMs);
        await page.screenshot({ path: pngPath, fullPage: true });
      } finally {
        await page.close();
      }
      artifacts.push({
        name: shot.name,
        theme: shot.theme,
        width: shot.width,
        htmlPath,
        pngPath,
      });
    }
  } finally {
    await browser.close();
  }

  return { outDir, bundlePath, artifacts };
}
