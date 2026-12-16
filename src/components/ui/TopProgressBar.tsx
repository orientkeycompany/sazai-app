import { memo, useEffect, useState } from "react";
import { AccessibilityInfo, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

const BAR_FRACTION = 0.4;

/** Hairline progress pinned to the bottom edge of its relative parent: 0px layout, hidden for fast loads. */
export const TopProgressBar = memo(function TopProgressBar({
  visible,
  delayMs = 80,
}: {
  visible: boolean;
  delayMs?: number;
}) {
  const opacity = useSharedValue(0);
  const progress = useSharedValue(0);
  const [width, setWidth] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
  }, []);

  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => {
      opacity.value = withTiming(1, { duration: 150 });
      progress.value = 0;
      if (!reduceMotion) {
        progress.value = withRepeat(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.quad) }), -1, false);
      }
    }, delayMs);
    return () => {
      clearTimeout(timer);
      opacity.value = withTiming(0, { duration: 150 }, (finished) => {
        if (finished) cancelAnimation(progress);
      });
    };
  }, [visible, delayMs, reduceMotion, opacity, progress]);

  useEffect(
    () => () => {
      cancelAnimation(opacity);
      cancelAnimation(progress);
    },
    [opacity, progress],
  );

  const barWidth = width * BAR_FRACTION;
  const barStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    width: barWidth,
    transform: [{ translateX: reduceMotion ? width * 0.3 : -barWidth + progress.value * (width + barWidth) }],
  }));

  return (
    <View
      pointerEvents="none"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      className="absolute bottom-0 left-0 right-0 z-20 h-[3px] overflow-hidden"
    >
      <Animated.View style={{ opacity }} className="absolute inset-0 bg-brand/15" />
      <Animated.View style={barStyle} className="h-full bg-brand" />
    </View>
  );
});
