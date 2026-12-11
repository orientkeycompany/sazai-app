import type { StyleProp, ViewStyle } from "react-native";
import { Pressable, type PressableProps } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { duration, easeOut, PRESS_SCALE, spring } from "@/core/motion/motion";

const AnimatedBase = Animated.createAnimatedComponent(Pressable);

export interface AnimatedPressableProps extends Omit<PressableProps, "style"> {
  style?: StyleProp<ViewStyle>;
  className?: string;
  pressScale?: number;
}

/** Pressable that shrinks on press-in and springs back on release. */
export function AnimatedPressable({
  style,
  pressScale = PRESS_SCALE,
  onPressIn,
  onPressOut,
  ...rest
}: AnimatedPressableProps) {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedBase
      {...rest}
      onPressIn={(e) => {
        scale.value = withTiming(pressScale, {
          duration: duration.press,
          easing: easeOut,
        });
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        scale.value = withSpring(1, spring.press);
        onPressOut?.(e);
      }}
      style={[style, animatedStyle]}
    />
  );
}
