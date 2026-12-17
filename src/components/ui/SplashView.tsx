import { StatusBar } from "expo-status-bar";
import { memo, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Image, Text, View } from "react-native";

import { SPLASH_GLOW, SPLASH_MARK } from "@/core/assets/brand";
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
  const glow = useSharedValue(0.55);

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
    glow.value = withRepeat(
      withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
  }, [barTranslateX, glow, logoOpacity, logoScale, textOpacity, textTranslateY]);

  const logoStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: logoScale.value }],
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: glow.value,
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

      <Animated.View style={logoStyle} className="items-center justify-center">
        <Animated.Image
          source={SPLASH_GLOW}
          style={[{ position: "absolute", width: 340, height: 340 }, glowStyle]}
          resizeMode="contain"
        />
        <Image
          source={SPLASH_MARK}
          fadeDuration={0}
          style={{ width: 82, height: 130 }}
          resizeMode="contain"
          accessibilityIgnoresInvertColors
        />
      </Animated.View>

      {/* Hangs below the centred mark so the native splash hands over to this one without a jump. */}
      <View style={{ position: "absolute", top: "50%", marginTop: 65 + 40 }} className="items-center">
        <Animated.View style={textStyle} className="items-center gap-1.5">
          <Text className="font-sans-bold text-[26px] tracking-tight text-white">
            {t("appName")}
          </Text>
          <Text className="font-sans text-[13.5px] text-white/60">
            {t("splashTagline")}
          </Text>
        </Animated.View>

        <View className="mt-10 h-1 w-28 overflow-hidden rounded-full bg-white/15">
          <Animated.View
            style={[{ backgroundColor: "#8B5CF6" }, barStyle]}
            className="h-full w-14 rounded-full"
          />
        </View>
      </View>
    </View>
  );
});
