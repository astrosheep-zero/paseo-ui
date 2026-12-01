import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import React from "react";
import ts from "typescript";
import { getRnStubState, installRnHostStubs, resetRnStubState } from "./helpers/rn-stub.ts";

installRnHostStubs();

const {
  CollapsibleFadeBox,
  CopyButton,
  DisclosureRow,
  InsetScrollBox,
  useCopyFeedback,
} = await import("@astrosheep/paseo-ui/primitives");

interface ElementNode {
  type: unknown;
  props?: Record<string, unknown>;
}

/** Minimal synchronous hook harness for testing hook/component state transitions without react-dom. */
function createHookHarness() {
  const states: unknown[] = [];
  const refs: Array<{ current: unknown }> = [];
  const cleanups: Array<() => void> = [];
  let stateCursor = 0;
  let refCursor = 0;
  let effectRan = false;

  const reactMock = {
    useState<T>(initial: T): [T, (next: T | ((prev: T) => T)) => void] {
      const idx = stateCursor++;
      if (!(idx in states)) states[idx] = initial;
      const setState = (next: T | ((prev: T) => T)) => {
        states[idx] = typeof next === "function" ? (next as (prev: T) => T)(states[idx] as T) : next;
      };
      return [states[idx] as T, setState];
    },
    useRef<T>(initial: T): { current: T } {
      const idx = refCursor++;
      if (!(idx in refs)) refs[idx] = { current: initial };
      return refs[idx] as { current: T };
    },
    useCallback<T>(fn: T): T {
      return fn;
    },
    useMemo<T>(fn: () => T): T {
      return fn();
    },
    useEffect(fn: () => void | (() => void)): void {
      if (!effectRan) {
        effectRan = true;
        const cleanup = fn();
        if (typeof cleanup === "function") cleanups.push(cleanup);
      }
    },
  };

  return {
    reactMock,
    render<T>(fn: () => T): T {
      stateCursor = 0;
      refCursor = 0;
      return fn();
    },
    unmount(): void {
      while (cleanups.length > 0) cleanups.pop()!();
    },
  };
}

test("InsetScrollBox wraps children in a bounded container with nestedScrollEnabled ScrollView", () => {
  const tree = InsetScrollBox({
    maxHeight: 240,
    backgroundColor: "#111",
    borderColor: "#333",
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    children: React.createElement("Text", null, "payload"),
  }) as unknown as ElementNode;

  assert.equal(tree.type, "View");
  const style = tree.props?.style as Record<string, unknown>;
  assert.equal(style.maxHeight, 240);
  assert.equal(style.backgroundColor, "#111");
  assert.equal(style.borderColor, "#333");
  assert.equal(style.borderRadius, 6);
  const scroll = tree.props?.children as ElementNode;
  assert.equal(scroll.type, "PaseoScrollView");
  assert.equal(scroll.props?.nestedScrollEnabled, true);

  const horizontalTree = InsetScrollBox({
    maxHeight: 200,
    backgroundColor: "#111",
    borderColor: "#333",
    horizontal: true,
    children: React.createElement("Text", null, "long command line"),
  }) as unknown as ElementNode;
  const outerScroll = horizontalTree.props?.children as ElementNode;
  const innerScroll = outerScroll.props?.children as ElementNode;
  assert.equal(innerScroll.type, "PaseoScrollView");
  assert.equal(innerScroll.props?.horizontal, true);
  assert.equal(typeof CollapsibleFadeBox, "function");
});

test("DisclosureRow exposes accessible button semantics and toggles child visibility", () => {
  let toggled = 0;
  const collapsed = DisclosureRow({
    expanded: false,
    onToggle: () => {
      toggled += 1;
    },
    accessibilityLabel: "Expand details",
    header: React.createElement("Text", null, "Header"),
    children: React.createElement("Text", null, "Body"),
  }) as unknown as ElementNode;

  const [pressable, body] = collapsed.props?.children as [ElementNode, unknown];
  assert.equal(pressable.type, "Pressable");
  assert.equal(pressable.props?.accessibilityRole, "button");
  assert.equal(pressable.props?.["aria-expanded"], false);
  assert.equal(body, null);
  (pressable.props?.onPress as () => void)();
  assert.equal(toggled, 1);

  const expanded = DisclosureRow({
    expanded: true,
    onToggle: () => {},
    accessibilityLabel: "Collapse details",
    header: React.createElement("Text", null, "Header"),
    children: React.createElement("Text", null, "Body"),
  }) as unknown as ElementNode;
  const [expandedPressable, expandedBody] = expanded.props?.children as [ElementNode, ElementNode];
  assert.equal(expandedPressable.props?.["aria-expanded"], true);
  assert.equal(expandedBody.type, "Text");

  const disabled = DisclosureRow({
    expanded: false,
    disabled: true,
    onToggle: () => {},
    accessibilityLabel: "Static row",
    header: React.createElement("Text", null, "Header"),
  }) as unknown as ElementNode;
  const [disabledPressable] = disabled.props?.children as [ElementNode, unknown];
  assert.equal(disabledPressable.props?.disabled, true);
  assert.equal(disabledPressable.props?.accessibilityRole, undefined);
  assert.equal(disabledPressable.props?.["aria-expanded"], undefined);
});

test("useCopyFeedback and CopyButton copy text, show toasts, reset timer, and clean up on unmount", async () => {
  resetRnStubState();
  assert.equal(typeof useCopyFeedback, "function");
  assert.equal(typeof CopyButton, "function");

  const harness = createHookHarness();
  const source = readFileSync(new URL("../dist/primitives/copy.js", import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const compiled = { exports: {} as Record<string, unknown> };
  const stubState = getRnStubState();
  new Function("require", "module", "exports", outputText)(
    (id: string) => {
      if (id === "react") return harness.reactMock;
      if (id === "react/jsx-runtime") {
        return {
          jsx: (type: unknown, props: Record<string, unknown>) => ({ type, props }),
          jsxs: (type: unknown, props: Record<string, unknown>) => ({ type, props }),
        };
      }
      if (id === "react-native") return { Pressable: "Pressable", Text: "Text" };
      if (id === "@getpaseo/plugin/client/ui") {
        return {
          Icon: "Icon",
          copyText: (text: string) => {
            if (stubState.shouldFailCopy) return Promise.reject(new Error("denied"));
            stubState.copiedTexts.push(text);
            return Promise.resolve();
          },
          useToast: () => ({
            show: (message: string, options?: unknown) =>
              stubState.toasts.push({ kind: "show", message, options }),
            error: (message: string) => stubState.toasts.push({ kind: "error", message }),
          }),
        };
      }
      throw new Error(`unexpected require: ${id}`);
    },
    compiled,
    compiled.exports,
  );

  const runCopyFeedback = compiled.exports.useCopyFeedback as typeof useCopyFeedback;
  const runCopyButton = compiled.exports.CopyButton as typeof CopyButton;

  // Test hook success + reset timer.
  let hook = harness.render(() => runCopyFeedback(20));
  assert.equal(hook.copied, false);
  const ok = await hook.copy("kei/demo", "kei/demo");
  assert.equal(ok, true);
  assert.deepEqual(stubState.copiedTexts, ["kei/demo"]);
  assert.equal(stubState.toasts[0]?.kind, "show");
  assert.equal(stubState.toasts[0]?.message, "Copied kei/demo");

  hook = harness.render(() => runCopyFeedback(20));
  assert.equal(hook.copied, true);
  await new Promise((resolve) => setTimeout(resolve, 40));
  hook = harness.render(() => runCopyFeedback(20));
  assert.equal(hook.copied, false);

  // Test failure toast path.
  stubState.shouldFailCopy = true;
  const failed = await hook.copy("kei/bad", "id");
  assert.equal(failed, false);
  assert.equal(stubState.toasts.at(-1)?.kind, "error");
  assert.equal(stubState.toasts.at(-1)?.message, "Could not copy id");

  // Test CopyButton rendering and unmount cleanup.
  stubState.shouldFailCopy = false;
  const btnHarness = createHookHarness();
  const btnCompiled = { exports: {} as Record<string, unknown> };
  new Function("require", "module", "exports", outputText)(
    (id: string) => {
      if (id === "react") return btnHarness.reactMock;
      if (id === "react/jsx-runtime") {
        return {
          jsx: (type: unknown, props: Record<string, unknown>) => ({ type, props }),
          jsxs: (type: unknown, props: Record<string, unknown>) => ({ type, props }),
        };
      }
      if (id === "react-native") return { Pressable: "Pressable", Text: "Text" };
      if (id === "@getpaseo/plugin/client/ui") {
        return {
          Icon: "Icon",
          copyText: (text: string) => {
            stubState.copiedTexts.push(text);
            return Promise.resolve();
          },
          useToast: () => ({
            show: (message: string, options?: unknown) =>
              stubState.toasts.push({ kind: "show", message, options }),
            error: (message: string) => stubState.toasts.push({ kind: "error", message }),
          }),
        };
      }
      throw new Error(`unexpected require: ${id}`);
    },
    btnCompiled,
    btnCompiled.exports,
  );
  const Button = btnCompiled.exports.CopyButton as typeof runCopyButton;
  const initialTree = btnHarness.render(() =>
    Button({
      value: "aku/123",
      label: "copy id",
      copiedLabel: "copied",
      color: "#888",
      copiedColor: "#0a0",
    }),
  ) as unknown as ElementNode;
  assert.equal(initialTree.type, "Pressable");
  assert.equal(initialTree.props?.accessibilityLabel, "Copy aku/123");
  (initialTree.props?.onPress as () => void)();
  await Promise.resolve();
  const afterTree = btnHarness.render(() =>
    Button({
      value: "aku/123",
      label: "copy id",
      copiedLabel: "copied",
      color: "#888",
      copiedColor: "#0a0",
    }),
  ) as unknown as ElementNode;
  assert.equal(afterTree.props?.accessibilityLabel, "Copied aku/123");
  const [iconEl] = afterTree.props?.children as [ElementNode, ElementNode];
  assert.equal(iconEl.props?.name, "Check");
  assert.equal(iconEl.props?.color, "#0a0");

  // Clean up both harnesses so no timers stay pending.
  btnHarness.unmount();
  harness.unmount();
});
