import { useMemo } from "react";
import { Text, View, type TextStyle, type ViewStyle } from "react-native";
import { Lexer, lexer } from "marked";
import { hairlineWidth, withAlpha, type Typography } from "../theme/index.js";
import { renderBlocks, renderInlines, type MarkdownStyles } from "./core.js";

export interface MarkdownTokens {
  readonly text: string;
  readonly muted: string;
  readonly heading: string;
  /** Optional explicit color for bold runs; omit to inherit parent text color. */
  readonly strong?: string;
  /** Optional explicit color for italic runs; omit to inherit parent text color. */
  readonly em?: string;
  readonly link: string;
  /** Optional explicit color for inline code & code blocks; omit to inherit parent text color on inlineCode. */
  readonly code?: string;
  readonly inlineCodeBg: string;
  readonly codeBg: string;
  readonly border: string;
  readonly quoteBg?: string;
  readonly quoteBorder?: string;
  readonly tableHeadBg?: string;
}

export type MarkdownProse = "sm" | "base" | "content";
export type MarkdownStyleSheet = MarkdownStyles & { block: ViewStyle };

export function createMarkdownStyles(
  tokens: MarkdownTokens,
  type: Typography,
  overrides?: Partial<MarkdownStyles>,
  prose: MarkdownProse = "base",
): MarkdownStyleSheet {
  const hairline = { borderColor: tokens.border, borderWidth: hairlineWidth };
  const proseStyle = type[prose];
  const headingStyle = prose === "content" ? type.lg : prose === "sm" ? type.sm : type.base;
  const base: MarkdownStyleSheet = {
    block: { gap: 8 },
    text: { ...proseStyle, color: tokens.text },
    heading: { ...headingStyle, fontWeight: "600", color: tokens.heading, letterSpacing: -0.1 },
    strong: { fontWeight: "600", ...(tokens.strong !== undefined ? { color: tokens.strong } : {}) },
    em: { fontStyle: "italic", ...(tokens.em !== undefined ? { color: tokens.em } : {}) },
    del: { color: tokens.muted, textDecorationLine: "line-through" },
    link: {
      color: tokens.link,
      textDecorationLine: "underline",
      textDecorationColor: withAlpha(tokens.link, 0.4),
    },
    // No borderRadius: a rounded background on nested Text paints a wrapped slab on iOS Fabric.
    inlineCode: {
      ...type.inlineCode,
      ...(tokens.code !== undefined ? { color: tokens.code } : {}),
      backgroundColor: tokens.inlineCodeBg,
    },
    codeBlock: { ...hairline, backgroundColor: tokens.codeBg, borderRadius: 4 },
    codeContent: { paddingHorizontal: 10, paddingVertical: 8 },
    codeText: { ...type.code, color: tokens.code ?? tokens.text },
    quote: {
      borderLeftWidth: 1,
      borderLeftColor: tokens.quoteBorder ?? tokens.border,
      backgroundColor: tokens.quoteBg ?? withAlpha(tokens.codeBg, 0.55),
      paddingLeft: 9,
      paddingRight: 8,
      paddingVertical: 4,
      borderRadius: 2,
      gap: 6,
    },
    quoteText: { color: tokens.muted },
    separator: { height: hairlineWidth, backgroundColor: tokens.border, marginVertical: 4 },
    list: { gap: 4 },
    listRow: { flexDirection: "row" },
    bullet: {
      ...proseStyle,
      color: tokens.muted,
      minWidth: 18,
      paddingRight: 6,
      textAlign: "right",
      fontVariant: ["tabular-nums"],
    },
    listItem: { flex: 1, gap: 4 },
    table: { ...hairline, borderRadius: 4, overflow: "hidden" },
    tableHead: { backgroundColor: tokens.tableHeadBg ?? tokens.codeBg },
    tableRow: { flexDirection: "row", borderTopWidth: hairlineWidth, borderTopColor: tokens.border },
    tableCell: { paddingVertical: 4, paddingHorizontal: 8 },
  };

  if (!overrides) return base;
  return {
    ...base,
    ...overrides,
  };
}

export interface MarkdownBlockProps {
  readonly text: string;
  readonly tokens: MarkdownTokens;
  readonly type: Typography;
  readonly prose?: MarkdownProse;
  readonly openLinks?: boolean;
  readonly overrides?: Partial<MarkdownStyles>;
  readonly textStyle?: TextStyle;
}

export function MarkdownBlock({
  text,
  tokens,
  type,
  prose = "base",
  openLinks = true,
  overrides,
  textStyle,
}: MarkdownBlockProps) {
  const styles = useMemo(
    () => createMarkdownStyles(tokens, type, overrides, prose),
    [tokens, type, overrides, prose],
  );
  const parsed = useMemo(() => lexer(text), [text]);
  return <View style={styles.block}>{renderBlocks(parsed, styles, "md", textStyle, openLinks)}</View>;
}

export interface MarkdownInlineProps {
  readonly text: string;
  readonly tokens: MarkdownTokens;
  readonly type: Typography;
  readonly prose?: MarkdownProse;
  readonly color?: string;
  readonly numberOfLines?: number;
  readonly openLinks?: boolean;
  readonly overrides?: Partial<MarkdownStyles>;
}

export function MarkdownInline({
  text,
  tokens,
  type,
  prose = "base",
  color,
  numberOfLines,
  openLinks = false,
  overrides,
}: MarkdownInlineProps) {
  const styles = useMemo(
    () => createMarkdownStyles(tokens, type, overrides, prose),
    [tokens, type, overrides, prose],
  );
  const parsed = useMemo(() => Lexer.lexInline(text), [text]);
  return (
    <Text
      {...(numberOfLines !== undefined ? { numberOfLines } : {})}
      style={{ ...styles.text, color: color ?? tokens.text }}
    >
      {renderInlines(parsed, styles, "inline", openLinks)}
    </Text>
  );
}
