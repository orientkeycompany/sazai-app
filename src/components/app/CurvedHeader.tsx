import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Bell, ChevronDown, LayoutGrid, Search, Store } from "lucide-react-native";
import { memo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Rect,
  Stop,
} from "react-native-svg";

import { ShortcutsDrawer } from "@/components/app/ShortcutsDrawer";
import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { WorkspaceSwitcherSheet } from "@/features/workspaces/WorkspaceSwitcherSheet";
import { useBadges } from "@/features/notifications/hooks";
import { useThemeColors } from "@/features/settings/theme";
import { useIsRtl } from "@/features/settings/ui";
import { useSessionStore } from "@/state/sessionStore";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "S";
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getGreetingKey(): "goodMorning" | "goodAfternoon" | "goodEvening" {
  const hour = new Date().getHours();
  if (hour < 12) return "goodMorning";
  if (hour < 18) return "goodAfternoon";
  return "goodEvening";
}

interface CurvedHeaderProps {
  children?: ReactNode;
}

export const CurvedHeader = memo(function CurvedHeader({
  children,
}: CurvedHeaderProps) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const user = useSessionStore((s) => s.user);
  const isRtl = useIsRtl();
  const colors = useThemeColors();
  const unread = useBadges()?.unread_notifications ?? 0;
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const name = user?.name ?? "";
  const workspaceName = user?.workspace_name ?? t("homeWorkspace");

  // Gradient sized from the measured header (every safe area); it fades into the page behind the quick actions.
  const [contentHeight, setContentHeight] = useState(0);
  const height = Math.round(contentHeight > 0 ? contentHeight : insets.top + 160);
  const w = Math.max(width, 320);

  return (
    <View className="relative">
      <StatusBar style="light" />
      <View pointerEvents="none" style={{ height }} className="absolute inset-x-0 top-0 overflow-hidden">
        <Svg width={w} height={height}>
          <Defs>
            <LinearGradient id="sazHeaderGrad" x1={isRtl ? "1" : "0"} y1="0" x2={isRtl ? "0" : "1"} y2="1">
              <Stop offset="0" stopColor="#4A3BA0" />
              <Stop offset="1" stopColor="#6A54D8" />
            </LinearGradient>
            <LinearGradient id="sazHeaderFade" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0.45" stopColor={colors.page} stopOpacity={0} />
              <Stop offset="1" stopColor={colors.page} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect width={w} height={height} fill="url(#sazHeaderGrad)" />
          <Circle cx={isRtl ? w * 0.08 : w * 0.92} cy={height * 0.12} r={w * 0.22} fill="#FFFFFF" fillOpacity={0.08} />
          <Rect width={w} height={height} fill="url(#sazHeaderFade)" />
        </Svg>
      </View>

      <SafeAreaView edges={["top"]} onLayout={(e) => setContentHeight(e.nativeEvent.layout.height)}>
        <View className="mx-auto w-full max-w-[1080px] px-5 pt-2 pb-10">
          <View className="flex-row items-center gap-3">
            <AnimatedPressable
              onPress={() => router.push("/(app)/(tabs)/settings")}
              accessibilityRole="button"
              accessibilityLabel={t("tabSettings")}
              className="h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-white/60 bg-white/15"
            >
              <Text className="font-sans-bold text-[14px] leading-[20px] text-white">
                {getInitials(name)}
              </Text>
            </AnimatedPressable>

            <View className="min-w-0 flex-1">
              <Text numberOfLines={1} className="font-sans text-[12px] leading-[18px] text-white/80">
                {t(getGreetingKey())}
              </Text>
              {name ? (
                <Text numberOfLines={1} className="font-sans-semibold text-[16px] leading-[24px] text-white">
                  {name}
                </Text>
              ) : null}
            </View>

            <View className="flex-row items-center gap-2">
              <GlassSurface variant="header-pill" interactive>
                <AnimatedPressable
                  onPress={() => router.push("/(app)/(tabs)/inbox")}
                  accessibilityRole="button"
                  accessibilityLabel={t("tabInbox")}
                  className="h-10 w-10 items-center justify-center"
                >
                  <Search size={18} strokeWidth={1.85} color="#FFFFFF" />
                </AnimatedPressable>
              </GlassSurface>

              <View>
                <GlassSurface variant="header-pill" interactive>
                  <AnimatedPressable
                    onPress={() => router.push("/(app)/notifications")}
                    accessibilityRole="button"
                    accessibilityLabel={
                      unread > 0 ? `${t("notifications")}, ${t("ntfUnreadCount", { count: unread })}` : t("notifications")
                    }
                    className="h-10 w-10 items-center justify-center"
                  >
                    <Bell size={18} strokeWidth={1.85} color="#FFFFFF" />
                  </AnimatedPressable>
                </GlassSurface>
                {unread > 0 ? (
                  <View
                    pointerEvents="none"
                    className="absolute -end-1 -top-1 h-[18px] min-w-[18px] items-center justify-center rounded-full border-[1.5px] border-white bg-danger px-1"
                  >
                    <Text style={{ fontVariant: ["tabular-nums"] }} className="font-num-semibold text-[10px] leading-[12px] text-white">
                      {unread > 99 ? "99+" : unread}
                    </Text>
                  </View>
                ) : null}
              </View>

              <GlassSurface variant="header-pill" interactive>
                <AnimatedPressable
                  onPress={() => setDrawerOpen(true)}
                  accessibilityRole="button"
                  accessibilityLabel={t("navShortcuts")}
                  className="h-10 w-10 items-center justify-center"
                >
                  <LayoutGrid size={18} strokeWidth={1.85} color="#FFFFFF" />
                </AnimatedPressable>
              </GlassSurface>
            </View>
          </View>

          <GlassSurface variant="pill" radius={14} interactive className="mt-3">
            <AnimatedPressable
              onPress={() => setSwitcherOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={t("switchWorkspace")}
              className="h-11 flex-row items-center gap-2 px-3"
            >
              <Store size={18} strokeWidth={1.75} color={colors.ink} />
              <Text numberOfLines={1} className="min-w-0 flex-1 font-sans-semibold text-[14px] leading-[22px] text-ink">
                {workspaceName}
              </Text>
              <ChevronDown size={18} strokeWidth={1.75} color={colors.muted} />
            </AnimatedPressable>
          </GlassSurface>

          {children ? <View className="mt-4">{children}</View> : null}
        </View>
      </SafeAreaView>

      <ShortcutsDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} />
      <WorkspaceSwitcherSheet
        visible={switcherOpen}
        onClose={() => setSwitcherOpen(false)}
      />
    </View>
  );
});
