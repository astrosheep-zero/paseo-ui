import { Fragment, useMemo } from "react";
import { Text, View, type TextStyle, type ViewStyle } from "react-native";
import { hairlineWidth, withAlpha, type Typography } from "../theme/index.js";
import { diffEdits, type TextEdit } from "./core.js";

export interface DiffTokens {
  readonly text: string;
  readonly muted: string;
  readonly add: string;
  readonly remove: string;
  readonly addBg?: string;
  readonly removeBg?: string;
  readonly surface?: string;
  readonly headerBg?: string;
  readonly border: string;
}

export interface DiffStyles {
  container: ViewStyle;
  header: ViewStyle;
  headerLabel: TextStyle;
  headerStats: TextStyle;
  row: ViewStyle;
  rowContext: ViewStyle;
  rowAdd: ViewStyle;
  rowRemove: ViewStyle;
  gutter: TextStyle;
  lineText: TextStyle;
  moreRow: ViewStyle;
  moreText: TextStyle;
}

export function createDiffStyles(
  tokens: DiffTokens,
  type: Typography,
  overrides?: Partial<DiffStyles>,
): DiffStyles {
  const mutedMono = { ...type.monoSm, color: tokens.muted };
  return {
    container: {
      borderWidth: hairlineWidth,
      borderColor: tokens.border,
      borderRadius: 4,
      overflow: "hidden",
      ...(tokens.surface !== undefined ? { backgroundColor: tokens.surface } : {}),
    },
    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderBottomWidth: hairlineWidth,
      borderBottomColor: tokens.border,
      ...(tokens.headerBg !== undefined ? { backgroundColor: tokens.headerBg } : {}),
    },
    headerLabel: mutedMono,
    headerStats: mutedMono,
    row: { flexDirection: "row", borderLeftWidth: 2, paddingHorizontal: 8 },
    rowContext: { borderLeftColor: "transparent" },
    rowAdd: {
      borderLeftColor: tokens.add,
      backgroundColor: tokens.addBg ?? withAlpha(tokens.add, 0.14),
    },
    rowRemove: {
      borderLeftColor: tokens.remove,
      backgroundColor: tokens.removeBg ?? withAlpha(tokens.remove, 0.14),
    },
    gutter: { ...type.code, color: tokens.muted, width: 18 },
    lineText: { ...type.code, color: tokens.text, flex: 1 },
    moreRow: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderTopWidth: hairlineWidth,
      borderTopColor: tokens.border,
    },
    moreText: mutedMono,
    ...overrides,
  };
}

export interface DiffBlockProps {
  readonly edits: readonly TextEdit[];
  readonly tokens: DiffTokens;
  readonly type: Typography;
  readonly maxLines?: number;
  readonly overrides?: Partial<DiffStyles>;
}

const gutter = { context: " ", add: "+", remove: "-" } as const;

export function DiffBlock({ edits, tokens, type, maxLines, overrides }: DiffBlockProps) {
  const { hunks } = useMemo(() => diffEdits(edits), [edits]);
  const styles = useMemo(() => createDiffStyles(tokens, type, overrides), [tokens, type, overrides]);
  if (edits.length === 0) return null;

  const rowStyles = { context: styles.rowContext, add: styles.rowAdd, remove: styles.rowRemove };
  const accents = { context: undefined, add: { color: tokens.add }, remove: { color: tokens.remove } };
  const divider = { borderTopWidth: hairlineWidth, borderTopColor: tokens.border };
  let hasPreviousHunk = false;
  let remaining = maxLines !== undefined && Number.isInteger(maxLines) && maxLines >= 0
    ? maxLines
    : Infinity;
  const omitted = Math.max(0, hunks.reduce((count, hunk) => count + hunk.lines.length, 0) - remaining);
  return (
    <View style={styles.container}>
      {hunks.map(({ lines, added, removed }, i) => {
        if (remaining === 0 && lines.length > 0) return null;
        const visible = lines.length <= remaining ? lines : lines.slice(0, remaining);
        remaining -= visible.length;
        const headerStyle = hasPreviousHunk ? [divider, styles.header] : styles.header;
        hasPreviousHunk = true;
        return (
          <Fragment key={i}>
            {hunks.length > 1 && (
              <View style={headerStyle}>
                <Text style={styles.headerLabel}>{`Edit ${i + 1} / ${hunks.length}`}</Text>
                {(added > 0 || removed > 0) && (
                  <Text style={styles.headerStats}>
                    {added > 0 && <Text style={accents.add}>{`+${added}`}</Text>}
                    {added > 0 && removed > 0 && " "}
                    {removed > 0 && <Text style={accents.remove}>{`-${removed}`}</Text>}
                  </Text>
                )}
              </View>
            )}
            {visible.map(({ kind, text }, j) => (
              <View key={j} style={[styles.row, rowStyles[kind]]}>
                <Text style={[styles.gutter, accents[kind]]}>{gutter[kind]}</Text>
                <Text selectable style={styles.lineText}>{text || " "}</Text>
              </View>
            ))}
          </Fragment>
        );
      })}
      {omitted > 0 && (
        <View style={styles.moreRow}>
          <Text style={styles.moreText}>{`... +${omitted} more lines`}</Text>
        </View>
      )}
    </View>
  );
}
