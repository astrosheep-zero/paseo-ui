import type { ReactNode } from "react";
import { Pressable, View, type Insets } from "react-native";
import { hitSlop as defaultHitSlop } from "../theme/index.js";

export interface DisclosureRowProps {
  readonly expanded: boolean;
  readonly onToggle: () => void;
  readonly disabled?: boolean;
  readonly accessibilityLabel: string;
  readonly hitSlop?: number | Insets;
  readonly header: ReactNode;
  readonly children?: ReactNode;
}

/**
 * Thin accessible disclosure wrapper with touch-safe `hitSlop` on mobile.
 * Timeline convention: pair with `ChevronDown` (collapsed) / `ChevronUp` (expanded).
 */
export function DisclosureRow({
  expanded,
  onToggle,
  disabled = false,
  accessibilityLabel,
  hitSlop = defaultHitSlop,
  header,
  children,
}: DisclosureRowProps) {
  return (
    <View>
      <Pressable
        disabled={disabled}
        onPress={onToggle}
        accessibilityLabel={accessibilityLabel}
        {...(!disabled
          ? {
              accessibilityRole: "button" as const,
              "aria-expanded": expanded,
              hitSlop,
            }
          : {})}
        style={({ pressed }) => ({
          opacity: pressed && !disabled ? 0.65 : 1,
        })}
      >
        {header}
      </Pressable>
      {expanded && children !== undefined && children !== null ? children : null}
    </View>
  );
}
