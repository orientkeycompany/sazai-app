import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Bell, ChevronDown, Search } from "lucide-react-native";
import { memo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  Stop,
} from "react-native-svg";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { WorkspaceSwitcherSheet } from "@/features/workspaces/WorkspaceSwitcherSheet";
import { useBadges } from "@/features/notifications/hooks";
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
  const unread = useBadges()?.unread_notifications ?? 0;
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const name = user?.name ?? "";
  const workspaceName = user?.workspace_name ?? t("homeWorkspace");

  // Grows with header content (quick actions) so cards overlap the curve instead of the page.
  const [contentHeight, setContentHeight] = useState(0);
  const waveHeight = Math.round(Math.max(insets.top + 168, contentHeight - 30));
  const wave = 22;
  const w = Math.max(width, 320);

  const wavePath = `M 0 0 L ${w} 0 L ${w} ${waveHeight - wave} C ${w * 0.72} ${waveHeight + 6} ${w * 0.36} ${waveHeight - wave * 1.9} 0 ${waveHeight - wave * 0.5} Z`;

  return (
    <View className="relative">
      <StatusBar style="light" />
      <View
        pointerEvents="none"
        style={{ height: waveHeight, transform: [{ scaleX: isRtl ? -1 : 1 }] }}
        className="absolute inset-x-0 top-0 overflow-hidden"
      >
        <Svg width={w} height={waveHeight}>
          <Defs>
            <LinearGradient id="sazHeaderGrad" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#4A3BA0" />
              <Stop offset="1" stopColor="#6A54D8" />
            </LinearGradient>
          </Defs>
          <Path d={wavePath} fill="url(#sazHeaderGrad)" />
          <Circle
            cx={w * 0.92}
            cy={waveHeight * 0.16}
            r={w * 0.22}
            fill="#FFFFFF"
            fillOpacity={0.09}
          />
          <Circle
            cx={w * 0.07}
            cy={waveHeight * 0.82}
            r={w * 0.18}
            fill="#FFFFFF"
            fillOpacity={0.07}
          />
        </Svg>
      </View>

      <SafeAreaView edges={["top"]} onLayout={(e) => setContentHeight(e.nativeEvent.layout.height)}>
        <View className="mx-auto w-full max-w-[1080px] px-5 pt-2 pb-10">
          <View className="flex-row items-center gap-2.5">
            <AnimatedPressable
              onPress={() => router.push("/(app)/(tabs)/settings")}
              accessibilityRole="button"
              accessibilityLabel={t("tabSettings")}
              className="h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-white/60 bg-white/15"
            >
              <Text className="font-sans-bold text-[14px] text-white">
                {getInitials(name)}
              </Text>
            </AnimatedPressable>

            <View className="flex-1 items-start">
              <GlassSurface variant="header-pill" interactive>
                <AnimatedPressable
                  onPress={() => setSwitcherOpen(true)}
                  accessibilityRole="button"
                  accessibilityLabel={t("switchWorkspace")}
                  className="flex-row items-center gap-1 px-3 py-1"
                >
                  <Text
                    numberOfLines={1}
                    className="max-w-[160px] font-sans-semibold text-[12.5px] text-white"
                  >
                    {workspaceName}
                  </Text>
                  <ChevronDown size={13} strokeWidth={2} color="#FFFFFF" />
                </AnimatedPressable>
              </GlassSurface>
              <Text
                numberOfLines={1}
                className="mt-1 font-sans text-[12px] text-white/80"
              >
                {name ? `${t(getGreetingKey())}, ${name}` : t(getGreetingKey())}
              </Text>
            </View>

            <View className="flex-row items-center gap-1.5">
              <GlassSurface variant="header-pill" interactive>
                <AnimatedPressable
                  onPress={() => router.push("/(app)/(tabs)/inbox")}
                  accessibilityRole="button"
                  accessibilityLabel={t("tabInbox")}
                  className="h-[38px] w-[38px] items-center justify-center"
                >
                  <Search size={18} strokeWidth={1.85} color="#FFFFFF" />
                </AnimatedPressable>
              </GlassSurface>

              <GlassSurface variant="header-pill" interactive>
                <AnimatedPressable
                  onPress={() => router.push("/(app)/notifications")}
                  accessibilityRole="button"
                  accessibilityLabel={
                    unread > 0 ? `${t("notifications")}, ${t("ntfUnreadCount", { count: unread })}` : t("notifications")
                  }
                  className="h-[38px] w-[38px] items-center justify-center"
                >
                  <Bell size={18} strokeWidth={1.85} color="#FFFFFF" />
                  {unread > 0 ? (
                    <View className="absolute -end-0.5 -top-0.5 h-[18px] min-w-[18px] items-center justify-center rounded-full border border-white bg-danger px-1">
                      <Text style={{ fontVariant: ["tabular-nums"] }} className="font-num-semibold text-[10px] text-white">
                        {unread > 99 ? "99+" : unread}
                      </Text>
                    </View>
                  ) : null}
                </AnimatedPressable>
              </GlassSurface>
            </View>
          </View>

          {children ? <View className="mt-4">{children}</View> : null}
        </View>
      </SafeAreaView>

      <WorkspaceSwitcherSheet
        visible={switcherOpen}
        onClose={() => setSwitcherOpen(false)}
      />
    </View>
  );
});
