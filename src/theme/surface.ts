import type { ViewStyle } from "react-native";
import type { PluginPlatform } from "./typography.js";

export interface BackgroundLayer {
  readonly image: string;
  readonly size?: string;
}

function isUrlLayer(image: string): boolean {
  return /^url\s*\(/i.test(image.trim());
}

/**
 * Emit CSS `backgroundImage` + `backgroundSize` on web, and React Native Fabric
 * `experimental_backgroundImage` on iOS/Android while automatically dropping `url(...)`
 * layers that Fabric ignores or rejects on native.
 */
export function bgImageStyle(
  platform: PluginPlatform,
  layers: readonly BackgroundLayer[],
): ViewStyle {
  const nonEmpty = layers.filter((layer) => layer.image.trim().length > 0);
  if (platform === "web") {
    if (nonEmpty.length === 0) return {};
    return {
      backgroundImage: nonEmpty.map((layer) => layer.image.trim()).join(", "),
      backgroundSize: nonEmpty.map((layer) => layer.size?.trim() || "100% 100%").join(", "),
    } as ViewStyle;
  }

  const nativeLayers = nonEmpty.filter((layer) => !isUrlLayer(layer.image));
  if (nativeLayers.length === 0) return {};
  return {
    experimental_backgroundImage: nativeLayers.map((layer) => layer.image.trim()).join(", "),
  } as ViewStyle;
}
