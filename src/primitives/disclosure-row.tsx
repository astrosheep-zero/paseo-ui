import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

export interface DisclosureRowProps {
  readonly expanded: boolean;
  readonly onToggle: () => void;
  readonly disabled?: boolean;
  readonly accessibilityLabel: string;
  readonly header: ReactNode;
  readonly children?: ReactNode;
}

export function DisclosureRow({
  expanded,
  onToggle,
  disabled = false,
  accessibilityLabel,
  header,
  children,
}: DisclosureRowProps) {
  return (
    <View>
      <Pressable
        disabled={disabled}
        onPress={onToggle}
        accessibilityLabel={accessibilityLabel}
        {...(!disabled ? { accessibilityRole: "button" as const, "aria-expanded": expanded } : {})}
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
