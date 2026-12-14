import { makeMutable, useAnimatedScrollHandler } from "react-native-reanimated";

export const DOCK_HEIGHT = 58;
export const dockBottomPadding = (bottomInset: number) => DOCK_HEIGHT + Math.max(bottomInset, 10) + 24;

// 1 = dock hidden. Shared across tab screens so the dock reacts on the UI thread.
export const dockHidden = makeMutable(0);

const THRESHOLD = 8;

/** Scroll handler: hides the dock on scroll down, shows it on scroll up. */
export function useDockScroll() {
  return useAnimatedScrollHandler({
    onScroll: (e, ctx: { last?: number }) => {
      const y = Math.max(0, e.contentOffset.y);
      const last = ctx.last ?? y;
      const dy = y - last;
      if (y < 24) dockHidden.value = 0;
      else if (dy > THRESHOLD) dockHidden.value = 1;
      else if (dy < -THRESHOLD) dockHidden.value = 0;
      if (Math.abs(dy) > THRESHOLD) ctx.last = y;
    },
  });
}
