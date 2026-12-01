import { useCallback, useState, type ReactNode } from "react";
import { Pressable, View, type LayoutChangeEvent } from "react-native";
import { ScrollView } from "@getpaseo/plugin/client/ui";
import { bgImageStyle, hitSlop, withAlpha, type PluginPlatform } from "../theme/index.js";

export interface CollapsibleFadeBoxProps {
  readonly expanded: boolean;
  readonly collapsedMaxHeight: number;
  readonly expandedMaxHeight?: number;
  /** Surface color of the enclosing card so the bottom overflow mist blends seamlessly. */
  readonly fadeColor: string;
  readonly platform: PluginPlatform;
  readonly fadeHeight?: number;
  /** Optional cue rendered beneath the fade when collapsed & overflowing (e.g. "+1 more message"). */
  readonly overflowHint?: ReactNode;
  readonly expandAccessibilityLabel?: string;
  readonly onOverflowChange?: (overflows: boolean) => void;
  readonly onExpand?: () => void;
  readonly children: ReactNode;
}

/**
 * Bounded collapsible content container that replaces hard clipping with a cross-platform
 * bottom surface fade (Web `backgroundImage` + native Fabric `experimental_backgroundImage`)
 * and an optional overflow affordance, while keeping children mounted across state transitions.
 */
export function CollapsibleFadeBox({
  expanded,
  collapsedMaxHeight,
  expandedMaxHeight = 280,
  fadeColor,
  platform,
  fadeHeight = 36,
  overflowHint,
  expandAccessibilityLabel,
  onOverflowChange,
  onExpand,
  children,
}: CollapsibleFadeBoxProps) {
  const [overflows, setOverflows] = useState(false);

  const reportHeight = useCallback(
    (height: number) => {
      const next = Math.ceil(height) > collapsedMaxHeight + 2;
      setOverflows((prev) => {
        if (prev !== next) {
          onOverflowChange?.(next);
        }
        return next;
      });
    },
    [collapsedMaxHeight, onOverflowChange],
  );

  const handleLayout = useCallback(
    (event: LayoutChangeEvent) => {
      reportHeight(event.nativeEvent.layout.height);
    },
    [reportHeight],
  );

  const collapsed = overflows && !expanded;
  const fadeStyle = bgImageStyle(platform, [
    {
      image: `linear-gradient(180deg, ${withAlpha(fadeColor, 0)} 0%, ${withAlpha(fadeColor, 0.74)} 58%, ${fadeColor} 100%)`,
    },
  ]);

  const scrollBody = (
    <View style={{ position: "relative" }}>
      <ScrollView
        style={{ maxHeight: expanded ? expandedMaxHeight : collapsedMaxHeight }}
        scrollEnabled={expanded && overflows}
        nestedScrollEnabled
        onContentSizeChange={(_, height) => reportHeight(height)}
      >
        <View onLayout={handleLayout}>{children}</View>
      </ScrollView>
      {collapsed ? (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: Math.min(fadeHeight, collapsedMaxHeight),
            ...fadeStyle,
          }}
        />
      ) : null}
    </View>
  );

  return (
    <View>
      {collapsed && onExpand !== undefined ? (
        <Pressable
          onPress={onExpand}
          accessibilityRole="button"
          {...(expandAccessibilityLabel !== undefined
            ? { accessibilityLabel: expandAccessibilityLabel }
            : {})}
          style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
        >
          {scrollBody}
        </Pressable>
      ) : (
        scrollBody
      )}
      {collapsed && overflowHint !== undefined && overflowHint !== null ? (
        onExpand !== undefined ? (
          <Pressable
            onPress={onExpand}
            hitSlop={hitSlop}
            accessibilityRole="button"
            {...(expandAccessibilityLabel !== undefined
              ? { accessibilityLabel: expandAccessibilityLabel }
              : {})}
            style={({ pressed }) => ({ paddingTop: 4, opacity: pressed ? 0.65 : 1 })}
          >
            {overflowHint}
          </Pressable>
        ) : (
          <View style={{ paddingTop: 4 }}>{overflowHint}</View>
        )
      ) : null}
    </View>
  );
}
