import { useEffect, type ReactNode } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";

import { duration, easeOut, stagger } from "@/core/motion/motion";

interface StaggeredItemProps {
  index: number;
  children: ReactNode;
  className?: string;
  style?: StyleProp<ViewStyle>;
}

/** Fades and slides children up on mount, 40ms later per index (first 10 only). */
export function StaggeredItem({
  index,
  children,
  className,
  style,
}: StaggeredItemProps) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(reduced ? 1 : 0);

  useEffect(() => {
    if (reduced) return;
    const delay = index < stagger.maxItems ? index * stagger.delay : 0;
    progress.value = withDelay(
      delay,
      withTiming(1, { duration: duration.base, easing: easeOut }),
    );
  }, [index, progress, reduced]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: (1 - progress.value) * stagger.offsetY }],
  }));

  return (
    <Animated.View className={className} style={[style, animatedStyle]}>
      {children}
    </Animated.View>
  );
}
