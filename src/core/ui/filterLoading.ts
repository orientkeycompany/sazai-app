import { useCallback, useEffect, useState } from "react";
import { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

const DIM_DELAY_MS = 180;

/** UI-thread opacity: stale rows recede only after a swap has been pending for 180ms. */
export function useFilterDim(loading: boolean) {
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (!loading) {
      opacity.value = withTiming(1, { duration: 160 });
      return;
    }
    const timer = setTimeout(() => {
      opacity.value = withTiming(0.55, { duration: 160 });
    }, DIM_DELAY_MS);
    return () => clearTimeout(timer);
  }, [loading, opacity]);
  useEffect(() => () => cancelAnimation(opacity), [opacity]);
  return useAnimatedStyle(() => ({ opacity: opacity.value }));
}

/** True once an uncached filter swap has been pending past `delayMs`: show skeleton rows instead of stale ones. */
export function useSwapSkeleton(swapping: boolean, delayMs = 120) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!swapping) {
      setOn(false);
      return;
    }
    const timer = setTimeout(() => setOn(true), delayMs);
    return () => clearTimeout(timer);
  }, [swapping, delayMs]);
  return on;
}

/** True only during a user pull-to-refresh, so filter and background fetches never drive RefreshControl. */
export function usePullRefresh(refetch: () => Promise<unknown>) {
  const [pulling, setPulling] = useState(false);
  const onRefresh = useCallback(() => {
    setPulling(true);
    void refetch().finally(() => setPulling(false));
  }, [refetch]);
  return { pulling, onRefresh };
}
