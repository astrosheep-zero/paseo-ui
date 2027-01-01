import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const PACKAGE_ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const PASEO_COMPILER_PATH =
  "/Users/astrosheep/Developer/keiyaku-v4/node_modules/@getpaseo/server/dist/server/server/plugins/compiler-build.js";

test("real Paseo plugin compiler bundles theme, markdown, diff, primitives, and envelope", async (t) => {
  if (!existsSync(PASEO_COMPILER_PATH)) {
    t.skip(`@getpaseo/server compiler not installed at ${PASEO_COMPILER_PATH}`);
    return;
  }

  const compiler = (await import(pathToFileURL(PASEO_COMPILER_PATH).href)) as {
    compilePlugin: (entries: {
      client?: string | null;
      server?: string | null;
    }) => Promise<{ clientBundle: string | null; serverBundle: string | null }>;
  };

  const workDir = await mkdtemp(join(tmpdir(), "paseo-ui-compiler-"));
  try {
    await mkdir(join(workDir, "shared"), { recursive: true });
    await mkdir(join(workDir, "client"), { recursive: true });
    await mkdir(join(workDir, "node_modules", "@astrosheep"), { recursive: true });

    // Link this built package + marked just as npm install does in a consuming Paseo plugin.
    await symlink(PACKAGE_ROOT, join(workDir, "node_modules", "@astrosheep", "paseo-ui"));
    await symlink(join(PACKAGE_ROOT, "node_modules", "marked"), join(workDir, "node_modules", "marked"));

    await writeFile(
      join(workDir, "package.json"),
      JSON.stringify({ name: "paseo-ui-compile-probe", type: "module" }),
      "utf8",
    );

    await writeFile(
      join(workDir, "shared", "envelope-check.ts"),
      `
import {
  extractDiagnosticLine,
  extractToolEnvelope,
  stripToolPrefix,
} from "@astrosheep/paseo-ui/envelope";

export function parseProbe(name: string, output: unknown, error?: unknown) {
  return {
    verb: stripToolPrefix(name, "probe"),
    envelope: extractToolEnvelope(output, error),
    diag: extractDiagnosticLine("failed\\ndiagnostic\\nprobe ok"),
  };
}
`,
      "utf8",
    );

    await writeFile(
      join(workDir, "client", "panel.tsx"),
      `
import type { PluginTheme } from "@getpaseo/plugin";
import {
  bgImageStyle,
  isDarkTheme,
  readableColor,
  typography,
  withAlpha,
} from "@astrosheep/paseo-ui/theme";
import {
  createMarkdownStyles,
  MarkdownBlock,
  MarkdownInline,
  renderBlocks,
} from "@astrosheep/paseo-ui/markdown";
import { DiffBlock, diffEdits } from "@astrosheep/paseo-ui/diff";
import {
  CollapsibleFadeBox,
  CopyButton,
  DisclosureRow,
  InsetScrollBox,
  useCopyFeedback,
} from "@astrosheep/paseo-ui/primitives";
import { parseProbe } from "../shared/envelope-check.js";

export function runClientProbe(theme: PluginTheme) {
  const type = typography(theme, "ios");
  const dark = isDarkTheme(theme);
  const bg = bgImageStyle("ios", [
    { image: "linear-gradient(180deg, rgba(255,255,255,0.1), rgba(255,255,255,0))" },
    { image: "url(data:image/png;base64,AAAA)" },
  ]);
  const styles = createMarkdownStyles(
    {
      text: theme.colors.foreground,
      muted: theme.colors.foregroundMuted,
      heading: theme.colors.foreground,
      strong: theme.colors.foreground,
      em: theme.colors.foregroundMuted,
      link: theme.colors.accent,
      code: theme.colors.foreground,
      inlineCodeBg: withAlpha(theme.colors.accent, 0.1),
      codeBg: theme.colors.surface0,
      border: theme.colors.border,
    },
    type,
  );
  const parsed = parseProbe("mcp__probe__ping", {
    content: [{ type: "text", text: '{"ok":true}' }],
  });
  return {
    dark,
    bg,
    readable: readableColor("#f1d9a4", theme.colors),
    inlineCodeHasBorderRadius: "borderRadius" in styles.inlineCode,
    parsed,
    diff: diffEdits([{ oldText: "before", newText: "after" }]),
    exportsPresent: {
      DiffBlock: typeof DiffBlock,
      MarkdownBlock: typeof MarkdownBlock,
      MarkdownInline: typeof MarkdownInline,
      renderBlocks: typeof renderBlocks,
      CollapsibleFadeBox: typeof CollapsibleFadeBox,
      CopyButton: typeof CopyButton,
      DisclosureRow: typeof DisclosureRow,
      InsetScrollBox: typeof InsetScrollBox,
      useCopyFeedback: typeof useCopyFeedback,
    },
  };
}
`,
      "utf8",
    );

    await writeFile(
      join(workDir, "index.client.tsx"),
      `export { runClientProbe } from "./client/panel.js";\n`,
      "utf8",
    );

    await writeFile(
      join(workDir, "index.server.ts"),
      `export { parseProbe } from "./shared/envelope-check.js";\n`,
      "utf8",
    );

    const { clientBundle, serverBundle } = await compiler.compilePlugin({
      client: join(workDir, "index.client.tsx"),
      server: join(workDir, "index.server.ts"),
    });

    assert.ok(clientBundle && clientBundle.length > 0, "expected compiled clientBundle");
    assert.ok(serverBundle && serverBundle.length > 0, "expected compiled serverBundle");

    // Positive control: this compiler retains a detectable marked marker when bundled.
    assert.ok(clientBundle.includes("Lexer"), "markdown client bundle should pull marked");

    // Server bundle imports only ./envelope via shared/, so marked must not be bundled there.
    assert.equal(serverBundle.includes("Lexer"), false, "server bundle must not pull marked");

    // Evaluate the compiled client bundle using host-provided externals just like Paseo does.
    const hostModules: Record<string, unknown> = {
      react: await import("react"),
      "react/jsx-runtime": await import("react/jsx-runtime"),
      "react-native": {
        Platform: { OS: "ios", select: (s: Record<string, unknown>) => s.ios ?? s.default },
        Linking: { openURL: () => Promise.resolve() },
        Text: "Text",
        View: "View",
        ScrollView: "ScrollView",
        Pressable: "Pressable",
      },
      "@getpaseo/plugin/client/ui": {
        Icon: "Icon",
        ScrollView: "PaseoScrollView",
        copyText: () => Promise.resolve(),
        useToast: () => ({ show() {}, error() {} }),
      },
    };
    const factory = new Function(`return ${clientBundle}`)() as (
      req: (id: string) => unknown,
    ) => { runClientProbe: (theme: unknown) => Record<string, unknown> };
    const clientExports = factory((id: string) => {
      if (!(id in hostModules)) throw new Error(`unexpected external require: ${id}`);
      return hostModules[id];
    });

    const probeResult = clientExports.runClientProbe({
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
    });

    assert.equal(probeResult.dark, true);
    assert.equal(probeResult.inlineCodeHasBorderRadius, false);
    assert.deepEqual(probeResult.bg, {
      experimental_backgroundImage:
        "linear-gradient(180deg, rgba(255,255,255,0.1), rgba(255,255,255,0))",
    });
    assert.deepEqual(probeResult.parsed, {
      verb: "ping",
      envelope: {
        text: '{"ok":true}',
        structured: { ok: true },
        isError: false,
      },
      diag: "probe ok",
    });
    assert.deepEqual(probeResult.diff, {
      hunks: [{
        lines: [{ kind: "remove", text: "before" }, { kind: "add", text: "after" }],
        added: 1,
        removed: 1,
      }],
      added: 1,
      removed: 1,
    });
    assert.deepEqual(probeResult.exportsPresent, {
      DiffBlock: "function",
      MarkdownBlock: "function",
      MarkdownInline: "function",
      renderBlocks: "function",
      CollapsibleFadeBox: "function",
      CopyButton: "function",
      DisclosureRow: "function",
      InsetScrollBox: "function",
      useCopyFeedback: "function",
    });

    // A client importing theme + primitives + envelope + diff must not bundle marked.
    const noMdDir = join(workDir, "no-md");
    await mkdir(join(noMdDir, "node_modules", "@astrosheep"), { recursive: true });
    await symlink(PACKAGE_ROOT, join(noMdDir, "node_modules", "@astrosheep", "paseo-ui"));
    await writeFile(
      join(noMdDir, "index.client.tsx"),
      `
import { isDarkTheme } from "@astrosheep/paseo-ui/theme";
import { DisclosureRow } from "@astrosheep/paseo-ui/primitives";
import { stripToolPrefix } from "@astrosheep/paseo-ui/envelope";
export { createDiffStyles, DiffBlock, diffEdits, diffLines } from "@astrosheep/paseo-ui/diff";
export { isDarkTheme, DisclosureRow, stripToolPrefix };
`,
      "utf8",
    );
    const noMd = await compiler.compilePlugin({
      client: join(noMdDir, "index.client.tsx"),
    });
    assert.ok(noMd.clientBundle && noMd.clientBundle.length > 0);
    assert.equal(
      noMd.clientBundle.includes("marked") || noMd.clientBundle.includes("Lexer"),
      false,
      "non-markdown client bundle must not pull marked",
    );
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
});
