import { isGlassEffectAPIAvailable, isLiquidGlassAvailable } from "expo-glass-effect";
import { Platform } from "react-native";

export type GlassTier =
  | "ios-liquid-glass"
  | "ios-blur"
  | "android-blur"
  | "android-translucent"
  | "web-glass";

let cachedTier: GlassTier | null = null;

/**
 * Detects the best glass rendering tier for the current OS & version:
 * - iOS 26+ (when Liquid Glass is available): native `GlassView`
 * - iOS < 26: native `BlurView` (`systemChromeMaterialLight`)
 * - Android 12+ (API 31+): frosted fill (native blur bleeds past rounded corners)
 * - Android < 12: clean translucent frosted surface
 * - Web: CSS `backdrop-filter: blur(20px) saturate(180%)`
 */
export function getGlassTier(): GlassTier {
  if (cachedTier) return cachedTier;

  if (Platform.OS === "ios") {
    try {
      cachedTier = isLiquidGlassAvailable() && isGlassEffectAPIAvailable() ? "ios-liquid-glass" : "ios-blur";
    } catch {
      cachedTier = "ios-blur";
    }
    return cachedTier;
  }

  if (Platform.OS === "android") {
    const apiLevel = Number(Platform.Version);
    cachedTier = Number.isFinite(apiLevel) && apiLevel >= 31
      ? "android-blur"
      : "android-translucent";
    return cachedTier;
  }

  cachedTier = "web-glass";
  return cachedTier;
}
