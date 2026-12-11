import { StatusBar } from "expo-status-bar";
import { memo, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Image, Text, View } from "react-native";

import { SPLASH_IMAGE } from "@/core/assets/brand";
import { duration, easeOut } from "@/core/motion/motion";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

export const SplashView = memo(function SplashView() {
  const { t } = useTranslation();

  const logoScale = useSharedValue(0.86);
  const logoOpacity = useSharedValue(0);
  const textOpacity = useSharedValue(0);
  const textTranslateY = useSharedValue(10);
  const barTranslateX = useSharedValue(-56);

  useEffect(() => {
    logoScale.value = withTiming(1, { duration: duration.slow, easing: easeOut });
    logoOpacity.value = withTiming(1, { duration: duration.slow, easing: easeOut });
    textOpacity.value = withDelay(
      160,
      withTiming(1, { duration: duration.base, easing: easeOut }),
    );
    textTranslateY.value = withDelay(
      160,
      withTiming(0, { duration: duration.base, easing: easeOut }),
    );
    barTranslateX.value = withRepeat(
      withTiming(112, { duration: 950, easing: Easing.inOut(Easing.ease) }),
      -1,
      false,
    );
  }, [barTranslateX, logoOpacity, logoScale, textOpacity, textTranslateY]);

  const logoStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: logoScale.value }],
  }));

  const textStyle = useAnimatedStyle(() => ({
    opacity: textOpacity.value,
    transform: [{ translateY: textTranslateY.value }],
  }));

  const barStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: barTranslateX.value }],
  }));

  return (
    <View
      style={{ backgroundColor: "#0D0A1A" }}
      className="flex-1 items-center justify-center px-6"
    >
      <StatusBar style="light" />

      <Animated.View style={logoStyle} className="items-center">
        <Image
          source={SPLASH_IMAGE}
          fadeDuration={0}
          style={{ width: 240, height: 240 }}
          resizeMode="contain"
          accessibilityIgnoresInvertColors
        />
      </Animated.View>

      <Animated.View style={textStyle} className="mt-2 items-center gap-1.5">
        <Text className="font-sans-bold text-[24px] tracking-tight text-white">
          {t("appName")}
        </Text>
        <Text className="font-sans text-[13.5px] text-white/60">
          {t("splashTagline")}
        </Text>
      </Animated.View>

      <View className="mt-8 h-1 w-28 overflow-hidden rounded-full bg-white/15">
        <Animated.View
          style={[{ backgroundColor: "#8B5CF6" }, barStyle]}
          className="h-full w-14 rounded-full"
        />
      </View>
    </View>
  );
});
