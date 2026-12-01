import type { ReactNode } from "react";
import { View } from "react-native";
import { ScrollView } from "@getpaseo/plugin/client/ui";
import { hairlineWidth } from "../theme/index.js";

export interface InsetScrollBoxProps {
  readonly maxHeight: number;
  readonly backgroundColor: string;
  readonly borderColor: string;
  readonly borderRadius?: number;
  readonly paddingHorizontal?: number;
  readonly paddingVertical?: number;
  /** Enable horizontal scrolling inside the bounded box (e.g. for raw commands/logs on compact screens). */
  readonly horizontal?: boolean;
  readonly children: ReactNode;
}

export function InsetScrollBox({
  maxHeight,
  backgroundColor,
  borderColor,
  borderRadius = 4,
  paddingHorizontal = 8,
  paddingVertical = 6,
  horizontal = false,
  children,
}: InsetScrollBoxProps) {
  return (
    <View
      style={{
        maxHeight,
        backgroundColor,
        borderColor,
        borderWidth: hairlineWidth,
        borderRadius,
        paddingHorizontal,
        paddingVertical,
      }}
    >
      <ScrollView nestedScrollEnabled>
        {horizontal ? (
          <ScrollView horizontal nestedScrollEnabled>
            {children}
          </ScrollView>
        ) : (
          children
        )}
      </ScrollView>
    </View>
  );
}
