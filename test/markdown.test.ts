import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { Lexer, lexer } from "marked";
import type { PluginTheme } from "@getpaseo/plugin";
import { getRnStubState, installRnHostStubs, resetRnStubState } from "./helpers/rn-stub.ts";

installRnHostStubs();

const { typography } = await import("@astrosheep/paseo-ui/theme");
const {
  createMarkdownStyles,
  MarkdownBlock,
  MarkdownInline,
  renderBlocks,
  renderInlines,
} = await import("@astrosheep/paseo-ui/markdown");

const THEME: PluginTheme = {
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

const TOKENS = {
  text: "#fafafa",
  muted: "#a1a5a4",
  heading: "#ffffff",
  strong: "#ffffff",
  em: "#c5cac9",
  link: "#6cb17b",
  code: "#e4e6ea",
  inlineCodeBg: "rgba(148,166,181,0.12)",
  codeBg: "#181b1a",
  border: "#252b2a",
};

interface ElementNode {
  type: unknown;
  props?: {
    children?: unknown;
    onPress?: () => void;
    horizontal?: boolean;
    selectable?: boolean;
    style?: unknown;
  };
}

function elements(node: unknown): ElementNode[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== "object") return [];
  const el = node as ElementNode;
  return [el, ...elements(el.props?.children)];
}

function textOf(node: unknown): string {
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (node == null) return "";
  if (typeof node === "object") return textOf((node as ElementNode).props?.children);
  return String(node);
}

test("createMarkdownStyles enforces square inlineCode (no borderRadius), optional color inheritance, and overrides", () => {
  const type = typography(THEME, "ios");
  const styles = createMarkdownStyles(TOKENS, type, {
    quote: { borderLeftWidth: 2, borderLeftColor: "#ff0000" },
  });
  assert.equal("borderRadius" in styles.inlineCode, false);
  assert.equal(styles.inlineCode.backgroundColor, TOKENS.inlineCodeBg);
  assert.equal(styles.quote.borderLeftWidth, 2);
  assert.equal(styles.block.gap, 8);

  // Omitting strong/em/code allows nested inline runs to inherit parent Text color (e.g. green diffs).
  const inherited = createMarkdownStyles(
    {
      text: TOKENS.text,
      muted: TOKENS.muted,
      heading: TOKENS.heading,
      link: TOKENS.link,
      inlineCodeBg: TOKENS.inlineCodeBg,
      codeBg: TOKENS.codeBg,
      border: TOKENS.border,
    },
    type,
  );
  assert.equal("color" in inherited.strong, false);
  assert.equal("color" in inherited.em, false);
  assert.equal("color" in inherited.inlineCode, false);
  assert.equal(inherited.codeText.color, TOKENS.text);

  // Prose selection maps directly to Paseo's sm / base / content typography tiers.
  const compact = createMarkdownStyles(TOKENS, type, undefined, "sm");
  assert.equal(compact.text.fontSize, 12);
  assert.equal(compact.bullet.fontSize, 12);
  assert.equal(compact.heading.fontSize, 12);
  const full = createMarkdownStyles(TOKENS, type, undefined, "content");
  assert.equal(full.text.fontSize, 15);
  assert.equal(full.bullet.fontSize, 15);
  assert.equal(full.heading.fontSize, 16);
});

test("inline nesting, entities, br, and empty-alt images render cleanly", () => {
  const styles = createMarkdownStyles(TOKENS, typography(THEME, "web"));
  const result = renderInlines(
    Lexer.lexInline("**bold *nested*** &mdash; &#65; &#x42; `a < b & c`<br>![](https://example.com/a.png)"),
    styles,
    "inline",
  );
  assert.equal(textOf(result), "bold nested — A B a < b & c\n[image]");
});

test("ordered starts and tight/loose task markers survive without duplicate checkboxes", () => {
  const styles = createMarkdownStyles(TOKENS, typography(THEME, "web"));
  const render = (md: string, openLinks?: boolean) => renderBlocks(lexer(md), styles, "test", undefined, openLinks);

  assert.match(textOf(render("3. third\n4. fourth")), /3\.third4\.fourth/);
  const tight = textOf(render("- [x] done\n- [ ] pending\n  - child"));
  assert.match(tight, /☑done/);
  assert.match(tight, /☐pending/);
  assert.match(tight, /•child/);
  const loose = textOf(render("- [x] first\n\n- [ ] second"));
  assert.equal(loose, "☑first☐second");
});

test("safe links open only when enabled and block unsafe schemes", () => {
  resetRnStubState();
  const styles = createMarkdownStyles(TOKENS, typography(THEME, "web"));
  const render = (md: string, openLinks?: boolean) => renderBlocks(lexer(md), styles, "test", undefined, openLinks);

  const disabled = elements(render("[ok](https://example.com?a=1&amp;b=2)", false)).find(
    (node) => typeof node.props?.onPress === "function",
  );
  assert.equal(disabled, undefined);

  const inlineDefault = elements(
    renderInlines(Lexer.lexInline("[peek](https://example.com)"), styles, "peek"),
  ).find((node) => typeof node.props?.onPress === "function");
  assert.equal(inlineDefault, undefined);

  const active = elements(
    render("[ok](https://example.com?a=1&amp;b=2) [bad](javascript:alert(1)) [mail](mailto:hi@example.com)"),
  );
  const handlers = active.filter((node) => typeof node.props?.onPress === "function");
  assert.equal(handlers.length, 2);
  for (const node of handlers) node.props!.onPress!();
  assert.deepEqual(getRnStubState().openedUrls, [
    "https://example.com?a=1&b=2",
    "mailto:hi@example.com",
  ]);
});

test("tables size by visible CJK/link text, stay horizontally scrollable, and keep raw code entities", () => {
  const styles = createMarkdownStyles(TOKENS, typography(THEME, "web"));
  const md = "# Heading\n\n| [详情](https://very-long.example.com/path/to/doc) | 状态说明 |\n| :--- | ---: |\n| x<br>y | 值 |\n\n```\n&amp;\n```";
  const nodes = elements(renderBlocks(lexer(md), styles, "tbl"));

  assert.equal(nodes.filter((n) => n.type === "ScrollView" && n.props?.horizontal).length, 2);
  assert.ok(
    nodes
      .filter((n) => n.type === "Text" && n.props?.selectable !== undefined)
      .every((n) => n.props?.selectable === true),
  );
  const headerCells = nodes
    .filter(
      (n) =>
        Array.isArray(n.props?.style) &&
        n.props.style.some((s: unknown) => typeof (s as { width?: unknown })?.width === "number"),
    )
    .slice(0, 2);
  const widths = headerCells.map(
    (n) =>
      ((n.props!.style as Array<{ width?: number }>).find((s) => typeof s?.width === "number")!
        .width)!,
  );
  assert.ok(widths[0]! < 80, `expected visible link text width < 80, got ${widths[0]}`);
  assert.ok(widths[1]! > 64, `expected CJK header width > 64, got ${widths[1]}`);
  assert.ok(nodes.some((n) => n.type === "Text" && textOf(n) === "&amp;"));
});

test("MarkdownBlock and MarkdownInline forward prose tiers into rendered text styles", () => {
  const internals = (React as unknown as {
    __CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE: { H: unknown };
  }).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
  const prev = internals.H;
  internals.H = { useMemo: <T,>(fn: () => T) => fn() };
  const fontSizeOf = (style: unknown): number | undefined => {
    const items = Array.isArray(style) ? style : [style];
    for (let i = items.length - 1; i >= 0; i--) {
      const entry = items[i] as { fontSize?: number } | undefined;
      if (typeof entry?.fontSize === "number") return entry.fontSize;
    }
    return undefined;
  };
  try {
    const type = typography(
      { ...THEME, fontSize: { sm: 11, base: 14, lg: 17, content: 16, code: 12 } } as PluginTheme,
      "web",
    );
    for (const [prose, expectedText, expectedHeading] of [
      ["sm", 11, 11],
      ["base", 14, 14],
      ["content", 16, 17],
    ] as const) {
      const block = MarkdownBlock({
        text: "# Title\n\nBody text",
        tokens: TOKENS,
        type,
        prose,
      }) as unknown as ElementNode;
      const textNodes = elements(block).filter((n) => n.type === "Text");
      const heading = textNodes.find((n) => textOf(n) === "Title");
      const body = textNodes.find((n) => textOf(n) === "Body text");
      assert.equal(fontSizeOf(heading?.props?.style), expectedHeading);
      assert.equal(fontSizeOf(body?.props?.style), expectedText);

      const inline = MarkdownInline({
        text: "Inline copy",
        tokens: TOKENS,
        type,
        prose,
      }) as unknown as ElementNode;
      assert.equal(fontSizeOf(inline.props?.style), expectedText);
    }
  } finally {
    internals.H = prev;
  }
});
