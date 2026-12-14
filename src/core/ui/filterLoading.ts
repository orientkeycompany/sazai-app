import { useAnimatedStyle, useDerivedValue, withTiming } from "react-native-reanimated";

/** Smooth fade for a list whose filter key is loading (previous results stay visible, dimmed). */
export function useFilterDim(loading: boolean) {
  const opacity = useDerivedValue(() => withTiming(loading ? 0.5 : 1, { duration: 160 }), [loading]);
  return useAnimatedStyle(() => ({ opacity: opacity.value }));
}
