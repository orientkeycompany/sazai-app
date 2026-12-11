import { Easing } from "react-native-reanimated";

/** Ease-out: fast start, soft deceleration. */
export const easeOut = Easing.bezier(0.22, 1, 0.36, 1);

export const duration = {
  press: 100,
  fast: 200,
  base: 250,
  slow: 300,
} as const;

export const spring = {
  press: { damping: 15, stiffness: 350, mass: 0.8 },
} as const;

export const PRESS_SCALE = 0.96;

export const stagger = {
  delay: 40,
  maxItems: 10,
  offsetY: 12,
} as const;
