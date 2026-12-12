import { X } from "lucide-react-native";
import { useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

import { easeOut } from "@/core/motion/motion";
import { ThemedModal } from "@/components/ui/ThemedModal";
import { cn } from "@/core/utils/cn";
import { useThemeColors } from "@/features/settings/theme";
import { findLanguage } from "@/l10n/languages";

interface AppSheetProps {
  visible: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  size?: "compact" | "tall";
  footer?: ReactNode;
  children: ReactNode;
  /** Adds horizontal padding around the body. */
  padded?: boolean;
}

const OPEN_MS = 320;
const CLOSE_MS = 220;
const DISMISS_DISTANCE = 120;
const DISMISS_VELOCITY = 900;

export function AppSheet({
  visible,
  title,
  subtitle,
  onClose,
  size = "tall",
  footer,
  children,
  padded = false,
}: AppSheetProps) {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const { height: screenHeight } = useWindowDimensions();
  const reduced = useReducedMotion();
  const isRtl = findLanguage(i18n.language).rtl;

  // Stays mounted through the exit animation; the Modal itself never animates.
  const [mounted, setMounted] = useState(visible);
  const progress = useSharedValue(0);
  const drag = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      drag.value = 0;
      progress.value = withTiming(1, { duration: reduced ? 150 : OPEN_MS, easing: easeOut });
    } else {
      progress.value = withTiming(0, { duration: reduced ? 120 : CLOSE_MS, easing: easeOut }, (done) => {
        if (done) scheduleOnRN(setMounted, false);
      });
    }
  }, [visible, reduced, drag, progress]);

  const pan = Gesture.Pan()
    .activeOffsetY(8)
    .onUpdate((e) => {
      drag.value = Math.max(0, e.translationY);
    })
    .onEnd((e) => {
      if (drag.value > DISMISS_DISTANCE || e.velocityY > DISMISS_VELOCITY) scheduleOnRN(onClose);
      // Always settle back: a parent that refuses to close (busy) must not leave the sheet dragged down.
      drag.value = withSpring(0, { damping: 22, stiffness: 260 });
    });

  const backdropStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  const sheetStyle = useAnimatedStyle(() =>
    reduced
      ? { opacity: progress.value, transform: [{ translateY: drag.value }] }
      : { transform: [{ translateY: (1 - progress.value) * screenHeight + drag.value }] },
  );

  if (!mounted) return null;

  return (
    <ThemedModal visible transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ flex: 1, justifyContent: "flex-end", direction: isRtl ? "rtl" : "ltr" }}
        >
          <Animated.View style={[StyleSheet.absoluteFill, backdropStyle]}>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={t("close")}
              style={[
                StyleSheet.absoluteFill,
                { backgroundColor: colors.scheme === "dark" ? "rgba(0, 0, 0, 0.6)" : "rgba(15, 12, 28, 0.42)" },
              ]}
            />
          </Animated.View>

          <Animated.View
            accessibilityViewIsModal
            style={[
              {
                width: "100%",
                maxWidth: 560,
                alignSelf: "center",
                backgroundColor: colors.surface,
                borderTopLeftRadius: 28,
                borderTopRightRadius: 28,
                maxHeight: size === "compact" ? "68%" : "86%",
                height: size === "tall" ? "84%" : undefined,
                shadowColor: "#141026",
                shadowOpacity: 0.16,
                shadowRadius: 24,
                shadowOffset: { width: 0, height: -6 },
                elevation: 16,
                overflow: "hidden",
              },
              sheetStyle,
            ]}
          >
            <GestureDetector gesture={pan}>
              <View>
                <View className="items-center pt-2.5 pb-1">
                  <View className="h-1 w-10 rounded-full bg-border" />
                </View>

                <View className="flex-row items-center justify-between gap-3 border-b border-divider px-5 py-3">
                  <View className="flex-1 gap-0.5">
                    <Text accessibilityRole="header" numberOfLines={1} className="font-sans-semibold text-[17px] text-ink">
                      {title}
                    </Text>
                    {subtitle ? (
                      <Text numberOfLines={1} className="font-sans text-[12.5px] text-muted">
                        {subtitle}
                      </Text>
                    ) : null}
                  </View>

                  <Pressable
                    onPress={onClose}
                    accessibilityRole="button"
                    accessibilityLabel={t("close")}
                    hitSlop={8}
                    className="h-9 w-9 items-center justify-center rounded-full border border-border bg-surface-soft"
                    style={({ pressed }) => [pressed ? { opacity: 0.75 } : undefined]}
                  >
                    <X size={18} strokeWidth={1.85} color={colors.text2} />
                  </Pressable>
                </View>
              </View>
            </GestureDetector>

            <View className={cn(size === "tall" ? "flex-1" : "flex-shrink", padded && "px-5 pt-3.5")}>
              {children}
            </View>

            {footer ? (
              <View
                style={{ paddingBottom: Math.max(insets.bottom, 16), backgroundColor: colors.surface }}
                className="border-t border-divider px-5 pt-3.5"
              >
                {footer}
              </View>
            ) : (
              <View style={{ height: Math.max(insets.bottom, 12) }} />
            )}
          </Animated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </ThemedModal>
  );
}
