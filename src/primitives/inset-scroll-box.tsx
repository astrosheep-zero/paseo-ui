import type { ReactNode } from "react";
import { View } from "react-native";
import { ScrollView } from "@getpaseo/plugin/client/ui";

export interface InsetScrollBoxProps {
  readonly maxHeight: number;
  readonly backgroundColor: string;
  readonly borderColor: string;
  readonly borderRadius?: number;
  readonly paddingHorizontal?: number;
  readonly paddingVertical?: number;
  readonly children: ReactNode;
}

export function InsetScrollBox({
  maxHeight,
  backgroundColor,
  borderColor,
  borderRadius = 4,
  paddingHorizontal = 8,
  paddingVertical = 6,
  children,
}: InsetScrollBoxProps) {
  return (
    <View
      style={{
        maxHeight,
        backgroundColor,
        borderColor,
        borderWidth: 0.5,
        borderRadius,
        paddingHorizontal,
        paddingVertical,
      }}
    >
      <ScrollView nestedScrollEnabled>{children}</ScrollView>
    </View>
  );
}
