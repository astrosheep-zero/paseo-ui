import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import type { DiffBlockProps, DiffLineKind } from "@astrosheep/paseo-ui/diff";
import { hairlineWidth, typography, withAlpha } from "@astrosheep/paseo-ui/theme";
import { installRnHostStubs } from "./helpers/rn-stub.ts";

installRnHostStubs();
const { createDiffStyles, diffEdits, diffLines, DiffBlock } = await import("@astrosheep/paseo-ui/diff");

function assertDiff(
  oldText: string,
  newText: string,
  added: number,
  removed: number,
  lines: readonly (readonly [DiffLineKind, string])[],
) {
  assert.deepEqual(diffLines(oldText, newText), {
    added,
    removed,
    lines: lines.map(([kind, text]) => ({ kind, text })),
  });
}

test("diffLines handles empty inputs, insertions, deletions, and replacements", () => {
  assertDiff("", "", 0, 0, []);
  assertDiff("", "one\ntwo", 2, 0, [["add", "one"], ["add", "two"]]);
  assertDiff("one\ntwo", "", 0, 2, [["remove", "one"], ["remove", "two"]]);
  assertDiff("old", "new", 1, 1, [["remove", "old"], ["add", "new"]]);
});

test("diffLines normalizes EOLs and preserves context and blank or trailing lines", () => {
  assertDiff("one\r\n\rtwo\r\n", "one\n\ntwo\n", 0, 0, [
    ["context", "one"], ["context", ""], ["context", "two"], ["context", ""],
  ]);
  assertDiff("one", "one\r", 1, 0, [["context", "one"], ["add", ""]]);
});

test("diffLines finds a shared middle subsequence and orders removals before additions", () => {
  assertDiff("head\nold 1\nkeep\nold 2\nold 3\ntail", "head\nnew 1\nnew 2\nkeep\nnew 3\ntail", 3, 3, [
    ["context", "head"], ["remove", "old 1"], ["add", "new 1"], ["add", "new 2"],
    ["context", "keep"], ["remove", "old 2"], ["remove", "old 3"], ["add", "new 3"],
    ["context", "tail"],
  ]);
  assertDiff("first\na\nb\nc", "a\nb\nc\nfirst", 1, 1, [
    ["remove", "first"], ["context", "a"], ["context", "b"], ["context", "c"], ["add", "first"],
  ]);
});

test("diffLines applies the LCS limit after trimming common prefix and suffix", () => {
  const middle = (label: string, size: number) =>
    Array.from({ length: size }, (_, i) => (i === 250 ? "anchor" : `${label} ${i}`));
  const padded = (lines: string[]) => [
    ...Array<string>(600).fill("head"), ...lines, ...Array<string>(600).fill("tail"),
  ].join("\n");
  const newText = padded(middle("new", 500));
  const within = diffLines(padded(middle("old", 500)), newText);
  assert.equal(within.added, 499);
  assert.equal(within.removed, 499);
  assert.ok(within.lines.some(({ kind, text }) => kind === "context" && text === "anchor"));

  const oversized = diffLines(padded(middle("old", 501)), newText);
  assert.equal(oversized.removed, 501);
  assert.equal(oversized.added, 500);
  assert.deepEqual(oversized.lines.slice(600, -600), [
    ...middle("old", 501).map((text) => ({ kind: "remove", text })),
    ...middle("new", 500).map((text) => ({ kind: "add", text })),
  ]);
});

const EDITS = [
  { oldText: "before", newText: "after\n" },
  { oldText: "", newText: "second\nlast" },
] as const;

test("diffEdits keeps one hunk per edit and sums counts", () => {
  assert.deepEqual(diffEdits([]), { hunks: [], added: 0, removed: 0 });
  assert.deepEqual(diffEdits(EDITS), {
    hunks: EDITS.map(({ oldText, newText }) => diffLines(oldText, newText)),
    added: 4,
    removed: 1,
  });
});

const TOKENS = { text: "#fafafa", muted: "#a1a5a4", add: "#6cb17b", remove: "#d8847b", border: "#252b2a" };
const TYPE = typography({
  colors: {
    surface0: "#181b1a", surface1: "#1e2120", surface2: "#272a29", border: TOKENS.border,
    foreground: TOKENS.text, foregroundMuted: TOKENS.muted, accent: "#20744a", accentForeground: "#fff",
    statusSuccess: TOKENS.add, statusWarning: "#c09664", statusDanger: TOKENS.remove,
  },
}, "ios");

test("createDiffStyles derives row colors and accepts token and style overrides", () => {
  const base = createDiffStyles(TOKENS, TYPE);
  assert.equal("backgroundColor" in base.container, false);
  assert.equal("backgroundColor" in base.header, false);
  assert.equal(base.rowAdd.backgroundColor, withAlpha(TOKENS.add, 0.14));
  assert.equal(base.rowRemove.backgroundColor, withAlpha(TOKENS.remove, 0.14));
  assert.equal(base.rowAdd.borderLeftColor, TOKENS.add);
  assert.equal(base.rowRemove.borderLeftColor, TOKENS.remove);
  const styled = createDiffStyles({ ...TOKENS, addBg: "#123", surface: "#234", headerBg: "#345" }, TYPE, {
    lineText: { color: "#456" },
  });
  assert.equal(styled.rowAdd.backgroundColor, "#123");
  assert.equal(styled.container.backgroundColor, "#234");
  assert.equal(styled.header.backgroundColor, "#345");
  assert.deepEqual(styled.lineText, { color: "#456" });
});

function renderDiff(edits: DiffBlockProps["edits"], maxLines?: number) {
  const internals = (React as unknown as {
    __CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE: { H: unknown };
  }).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
  const previous = internals.H;
  internals.H = { useMemo: <T,>(fn: () => T) => fn() };
  try {
    return DiffBlock({ edits, type: TYPE, tokens: TOKENS, ...(maxLines === undefined ? {} : { maxLines }) });
  } finally {
    internals.H = previous;
  }
}

type HostProps = { children?: React.ReactNode; selectable?: boolean; style?: unknown };
function hostNodes(node: React.ReactNode, type: "View" | "Text"): HostProps[] {
  if (Array.isArray(node)) return node.flatMap((child) => hostNodes(child, type));
  if (!React.isValidElement<HostProps>(node)) return [];
  const children = hostNodes(node.props.children, type);
  return node.type === type ? [node.props, ...children] : children;
}

function textNodes(node: React.ReactNode) {
  return hostNodes(node, "Text").filter(({ children }) => typeof children === "string");
}

function styleOf(node: HostProps | undefined): { color?: string; borderTopWidth?: number; borderTopColor?: string } {
  return Object.assign({}, ...[node?.style].flat());
}

function dividedLabels(node: React.ReactNode) {
  return hostNodes(node, "View")
    .filter((view) => {
      const style = styleOf(view);
      return style.borderTopWidth === hairlineWidth && style.borderTopColor === TOKENS.border;
    })
    .map(({ children }) => textNodes(children)[0]?.children);
}

test("DiffBlock renders no container for empty edits or header for a single edit", () => {
  assert.equal(renderDiff([]), null);
  const nodes = textNodes(renderDiff([{ oldText: "context\nbefore", newText: "context\nafter\n" }]));
  assert.deepEqual(nodes.map((node) => node.children), [" ", "context", "-", "before", "+", "after", "+", " "]);
  assert.deepEqual(nodes.filter((node) => node.selectable).map((node) => node.children), ["context", "before", "after", " "]);
  assert.equal(styleOf(nodes[0]).color, TOKENS.muted);
});

test("DiffBlock accents gutters and nonzero stats and divides subsequent edit headers", () => {
  const tree = renderDiff(EDITS);
  const nodes = textNodes(tree);
  assert.deepEqual(nodes.map((node) => node.children), [
    "Edit 1 / 2", "+2", "-1", "-", "before", "+", "after", "+", " ",
    "Edit 2 / 2", "+2", "+", "second", "+", "last",
  ]);
  for (const [text, color] of [["+", TOKENS.add], ["-", TOKENS.remove], ["+2", TOKENS.add], ["-1", TOKENS.remove]]) {
    assert.equal(styleOf(nodes.find((node) => node.children === text)).color, color);
  }
  assert.deepEqual(dividedLabels(tree), ["Edit 2 / 2"]);
});

test("DiffBlock maxLines counts diff rows across hunks, including blank lines", () => {
  const limited = textNodes(renderDiff(EDITS, 4));
  assert.deepEqual(limited.filter((node) => node.selectable).map((node) => node.children), [
    "before", "after", " ", "second",
  ]);
  assert.equal(limited.at(-1)?.children, "... +1 more lines");
  const clipped = renderDiff(EDITS, 3);
  assert.ok(!textNodes(clipped).some((node) => node.children === "Edit 2 / 2"));
  assert.deepEqual(dividedLabels(clipped), ["... +2 more lines"]);
  assert.deepEqual(textNodes(renderDiff(EDITS, 0)).map((node) => node.children), ["... +5 more lines"]);
  for (const limit of [5, -1, 1.5]) {
    assert.deepEqual(textNodes(renderDiff(EDITS, limit)), textNodes(renderDiff(EDITS)));
  }
});

test("DiffBlock retains genuinely empty edit headers without a leading divider", () => {
  const tree = renderDiff([EDITS[0], { oldText: "", newText: "" }], 0);
  assert.deepEqual(textNodes(tree).map((node) => node.children), ["Edit 2 / 2", "... +3 more lines"]);
  assert.deepEqual(dividedLabels(tree), ["... +3 more lines"]);
});
