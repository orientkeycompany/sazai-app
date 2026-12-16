import { I18nManager, Platform } from "react-native";

export interface HorizontalRtlConfig {
  mirror: boolean;
  scrollDirection: "ltr" | "rtl";
  itemDirection: "ltr" | "rtl";
}

/**
 * Computes layout/mirror settings for horizontal ScrollView/FlatList when the app
 * toggles RTL via Yoga `direction` without restarting via I18nManager.
 * Mirroring with `scaleX: -1` on native keeps item 0 anchored at scroll offset x = 0
 * (the visual start edge) on frame 0 with zero flicker.
 */
export function getHorizontalRtlConfig(
  isRtl: boolean,
  platformOs: string = Platform.OS,
  nativeRtl: boolean = I18nManager.isRTL,
): HorizontalRtlConfig {
  const appDirection = isRtl ? "rtl" : "ltr";
  const mirror = platformOs !== "web" && isRtl !== nativeRtl;
  return {
    mirror,
    scrollDirection: mirror ? (nativeRtl ? "rtl" : "ltr") : appDirection,
    itemDirection: appDirection,
  };
}
