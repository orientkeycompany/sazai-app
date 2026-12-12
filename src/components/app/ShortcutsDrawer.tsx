import { router, type Href } from "expo-router";
import { Lock, X } from "lucide-react-native";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { ThemedModal } from "@/components/ui/ThemedModal";
import { SHORTCUTS } from "@/features/home/shortcuts";
import { usePlanLocked } from "@/features/settings/hooks";
import { useThemeColors } from "@/features/settings/theme";
import { useIsRtl } from "@/features/settings/ui";

/** Side panel with every module shortcut; slides in from the end edge (left in RTL). */
export function ShortcutsDrawer({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const isRtl = useIsRtl();
  const locked = usePlanLocked();
  const { width } = useWindowDimensions();
  const panel = Math.min(320, Math.round(width * 0.82));
  const [mounted, setMounted] = useState(visible);
  const progress = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      progress.value = withTiming(1, { duration: 260, easing: Easing.out(Easing.cubic) });
    } else {
      progress.value = withTiming(0, { duration: 200, easing: Easing.in(Easing.cubic) }, (done) => {
        if (done) scheduleOnRN(setMounted, false);
      });
    }
  }, [visible, progress]);

  const backdrop = useAnimatedStyle(() => ({ opacity: progress.value }));
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - progress.value) * panel * (isRtl ? -1 : 1) }] }));

  if (!mounted) return null;

  const open = (href: string) => {
    onClose();
    router.push(href as Href);
  };

  return (
    <ThemedModal visible transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <Animated.View style={backdrop} className="absolute inset-0 bg-black/45">
        <Pressable className="flex-1" onPress={onClose} accessibilityRole="button" accessibilityLabel={t("close")} />
      </Animated.View>
      <Animated.View
        accessibilityViewIsModal
        style={[slide, { width: panel, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }]}
        className="absolute end-0 top-0 bottom-0 rounded-s-[28px] border-s border-border bg-surface"
      >
        <View className="flex-row items-center gap-2 px-5 pb-3">
          <Text accessibilityRole="header" className="flex-1 font-sans-bold text-[19px] text-ink">
            {t("navShortcuts")}
          </Text>
          <AnimatedPressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t("close")}
            className="h-9 w-9 items-center justify-center rounded-full bg-field"
          >
            <X size={17} strokeWidth={2} color={colors.text2} />
          </AnimatedPressable>
        </View>
        <ScrollView contentContainerClassName="gap-1 px-3 pb-4">
          {SHORTCUTS.map(({ href, label, Icon, paid }) => (
            <AnimatedPressable
              key={href}
              onPress={() => open(href)}
              accessibilityRole="button"
              accessibilityLabel={paid && locked ? `${t(label)}, ${t("navNeedsPlan")}` : t(label)}
              className="min-h-[52px] flex-row items-center gap-3 rounded-[16px] px-3"
            >
              <View className="h-9 w-9 items-center justify-center rounded-xl bg-brand-soft">
                <Icon size={18} strokeWidth={1.75} color={colors.brand} />
              </View>
              <Text numberOfLines={1} className="flex-1 font-sans-medium text-[15px] text-ink">
                {t(label)}
              </Text>
              {paid && locked ? <Lock size={14} strokeWidth={2} color={colors.faint} /> : null}
            </AnimatedPressable>
          ))}
        </ScrollView>
      </Animated.View>
    </ThemedModal>
  );
}
