import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from "lucide-react-native";
import { useThemeColors } from "@/features/settings/theme";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { duration, easeOut } from "@/core/motion/motion";
import { useToastStore } from "@/state/toastStore";

export function ToastHost() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const current = useToastStore((s) => s.current);
  const hide = useToastStore((s) => s.hide);

  const translateY = useSharedValue(-24);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (current) {
      translateY.value = -20;
      opacity.value = 0;
      translateY.value = withTiming(0, { duration: duration.base, easing: easeOut });
      opacity.value = withTiming(1, { duration: duration.fast, easing: easeOut });
    }
  }, [current, opacity, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  if (!current) return null;

  const isError = current.tone === "error";
  const isWarning = current.tone === "warning";
  const isSuccess = current.tone === "success";

  const icon = isError ? (
    <AlertCircle size={18} strokeWidth={2} color={colors.danger} />
  ) : isWarning ? (
    <AlertTriangle size={18} strokeWidth={2} color={colors.warning} />
  ) : isSuccess ? (
    <CheckCircle2 size={18} strokeWidth={2} color={colors.success} />
  ) : (
    <Info size={18} strokeWidth={2} color={colors.brand} />
  );

  const tint = isError
    ? colors["danger-bg"]
    : isWarning
      ? colors["warning-bg"]
      : isSuccess
        ? colors["success-bg"]
        : colors.surface;

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        top: insets.top + 10,
        left: 16,
        right: 16,
        zIndex: 100,
        alignItems: "center",
      }}
    >
      <Animated.View
        style={[{ width: "100%", maxWidth: 480 }, animatedStyle]}
        accessibilityRole={isError || isWarning ? "alert" : undefined}
        accessibilityLiveRegion="polite"
      >
        <GlassSurface
          variant="card"
          tint={tint}
          className="flex-row items-center gap-3 px-4 py-3"
        >
          {icon}
          <Text className="flex-1 font-sans-medium text-[13.5px] leading-[21px] text-ink">
            {current.message}
          </Text>
          <AnimatedPressable
            onPress={hide}
            accessibilityRole="button"
            accessibilityLabel={t("close")}
            hitSlop={8}
            className="h-7 w-7 items-center justify-center rounded-full bg-black/5"
          >
            <X size={14} strokeWidth={2} color={colors.text2} />
          </AnimatedPressable>
        </GlassSurface>
      </Animated.View>
    </View>
  );
}
