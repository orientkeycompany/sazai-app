import { AlertCircle, CheckCircle2, Info, X } from "lucide-react-native";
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
  const isSuccess = current.tone === "success";

  const icon = isError ? (
    <AlertCircle size={18} strokeWidth={2} color="#B91C1C" />
  ) : isSuccess ? (
    <CheckCircle2 size={18} strokeWidth={2} color="#15803D" />
  ) : (
    <Info size={18} strokeWidth={2} color="#6A54D8" />
  );

  const tint = isError
    ? "rgba(254, 241, 241, 0.88)"
    : isSuccess
      ? "rgba(232, 247, 238, 0.88)"
      : "rgba(255, 255, 255, 0.88)";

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
        accessibilityLiveRegion="polite"
      >
        <GlassSurface
          variant="card"
          tint={tint}
          className="flex-row items-center gap-3 px-4 py-3"
        >
          {icon}
          <Text className="flex-1 font-sans-medium text-[13.5px] leading-5 text-ink">
            {current.message}
          </Text>
          <AnimatedPressable
            onPress={hide}
            accessibilityRole="button"
            accessibilityLabel={t("close")}
            hitSlop={8}
            className="h-7 w-7 items-center justify-center rounded-full bg-black/5"
          >
            <X size={14} strokeWidth={2} color="#4A4760" />
          </AnimatedPressable>
        </GlassSurface>
      </Animated.View>
    </View>
  );
}
