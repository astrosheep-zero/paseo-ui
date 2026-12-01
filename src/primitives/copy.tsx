import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, Text, type TextStyle } from "react-native";
import { Icon, copyText, useToast } from "@getpaseo/plugin/client/ui";

export interface CopyFeedback {
  readonly copied: boolean;
  readonly copy: (value: string, label?: string) => Promise<boolean>;
}

/**
 * Copy text through Paseo's host clipboard + toast API, flipping `copied` true
 * for `resetMs` milliseconds and cleaning up the timer on unmount.
 */
export function useCopyFeedback(resetMs = 1400): CopyFeedback {
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  const copy = useCallback(
    async (value: string, label?: string): Promise<boolean> => {
      try {
        await copyText(value);
        if (mountedRef.current) {
          setCopied(true);
          if (timerRef.current !== null) {
            clearTimeout(timerRef.current);
          }
          timerRef.current = setTimeout(() => {
            timerRef.current = null;
            if (mountedRef.current) {
              setCopied(false);
            }
          }, resetMs);
        }
        toast.show(label ? `Copied ${label}` : "Copied", {
          variant: "success",
          durationMs: Math.max(resetMs, 1500),
        });
        return true;
      } catch {
        toast.error(label ? `Could not copy ${label}` : "Could not copy");
        return false;
      }
    },
    [resetMs, toast],
  );

  return { copied, copy };
}

export interface CopyButtonProps {
  readonly value: string;
  readonly label?: string;
  readonly copiedLabel?: string;
  readonly color: string;
  readonly copiedColor: string;
  readonly textStyle?: TextStyle;
  readonly iconSize?: number;
}

export function CopyButton({
  value,
  label = "copy",
  copiedLabel = "copied",
  color,
  copiedColor,
  textStyle,
  iconSize = 11,
}: CopyButtonProps) {
  const { copied, copy } = useCopyFeedback();
  const activeColor = copied ? copiedColor : color;
  const toastLabel = value.length <= 48 && !value.includes("\n") ? value : undefined;

  return (
    <Pressable
      onPress={() => {
        void copy(value, toastLabel);
      }}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={copied ? `Copied ${value}` : `Copy ${value}`}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        opacity: pressed ? 0.5 : 1,
      })}
    >
      <Icon name={copied ? "Check" : "Copy"} size={iconSize} color={activeColor} />
      <Text style={[textStyle, { color: activeColor }]}>
        {copied ? copiedLabel : label}
      </Text>
    </Pressable>
  );
}
