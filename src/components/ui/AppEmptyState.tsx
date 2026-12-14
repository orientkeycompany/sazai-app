import { useFocusEffect } from "expo-router";
import { memo, useCallback, useEffect, useState, type ReactNode } from "react";
import { AccessibilityInfo, AppState, Text, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Path, Rect } from "react-native-svg";

import { useThemeColors } from "@/features/settings/theme";

interface AppEmptyStateProps {
  title: string;
  body?: string;
  action?: ReactNode;
  /** Inline block inside a card or section instead of filling the viewport. */
  compact?: boolean;
}

/** True only while the screen is focused, the app is active and motion is not reduced. */
function useCanAnimate(): boolean {
  const [focused, setFocused] = useState(true);
  const [active, setActive] = useState(AppState.currentState === "active");
  const [reduceMotion, setReduceMotion] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  useEffect(() => {
    let live = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((v) => live && setReduceMotion(v));
    const motion = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);
    const app = AppState.addEventListener("change", (s) => setActive(s === "active"));
    return () => {
      live = false;
      motion.remove();
      app.remove();
    };
  }, []);

  return focused && active && !reduceMotion;
}

function Illustration({ size }: { size: number }) {
  const colors = useThemeColors();
  const canAnimate = useCanAnimate();
  const y = useSharedValue(0);

  useEffect(() => {
    if (canAnimate) {
      y.value = withRepeat(
        withSequence(
          withTiming(-4, { duration: 1600, easing: Easing.inOut(Easing.quad) }),
          withTiming(0, { duration: 1600, easing: Easing.inOut(Easing.quad) }),
        ),
        -1,
      );
    } else {
      cancelAnimation(y);
      y.value = 0;
    }
    return () => cancelAnimation(y);
  }, [canAnimate, y]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));

  return (
    <Animated.View style={style} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 96 96">
        <Circle cx={48} cy={48} r={44} fill={colors["brand-soft"]} />
        <Rect x={24} y={30} width={48} height={38} rx={10} fill={colors.surface} stroke={colors.border} strokeWidth={1.5} />
        <Path d="M24 50h12l4 6h16l4-6h12" fill="none" stroke={colors.brand} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        <Rect x={34} y={38} width={28} height={4} rx={2} fill={colors.border} />
      </Svg>
    </Animated.View>
  );
}

export const AppEmptyState = memo(function AppEmptyState({ title, body, action, compact = false }: AppEmptyStateProps) {
  return (
    <View className={compact ? "items-center px-6 py-10" : "flex-1 items-center justify-center px-6 py-10"} style={compact ? undefined : { flexGrow: 1 }}>
      <Animated.View entering={FadeInDown.duration(260)} className="w-full max-w-[560px] items-center gap-4">
        <Illustration size={compact ? 72 : 96} />
        <View className="items-center gap-2">
          <Text accessibilityRole="header" className="text-center font-sans-semibold text-[17px] leading-[26px] text-ink">
            {title}
          </Text>
          {body ? <Text className="max-w-[340px] text-center font-sans text-[14px] leading-[22px] text-muted">{body}</Text> : null}
        </View>
        {action ? <View className="mt-2 w-full max-w-[340px] self-center">{action}</View> : null}
      </Animated.View>
    </View>
  );
});
