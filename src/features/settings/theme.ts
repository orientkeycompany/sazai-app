import { useMemo } from "react";
import { useColorScheme } from "react-native";

import { useAppearanceStore, type Accent } from "@/features/settings/appearanceStore";

export type Scheme = "light" | "dark";

const LIGHT = {
  page: "#FDFDFE",
  canvas: "#FDFDFE",
  surface: "#FFFFFF",
  "surface-soft": "#FAF9FD",
  ink: "#13111C",
  text2: "#4A4760",
  muted: "#6B6880",
  faint: "#8A87A0",
  placeholder: "#B4B2C3",
  border: "#E2E0EC",
  divider: "#EEEBF5",
  field: "#F2F0F9",
  success: "#15803D",
  "success-bg": "#E8F7EE",
  warning: "#B45309",
  "warning-bg": "#FFF4E0",
  danger: "#B91C1C",
  "danger-bg": "#FEF1F1",
  info: "#075985",
  "info-bg": "#E0F2FE",
};

const DARK: typeof LIGHT = {
  page: "#0F0F13",
  canvas: "#0F0F13",
  surface: "#1C1C21",
  "surface-soft": "#17171C",
  ink: "#F4F3FA",
  text2: "#C9C7D8",
  muted: "#A19FB5",
  faint: "#8A87A0",
  placeholder: "#6E6C80",
  border: "#37363E",
  divider: "#2B2A33",
  field: "#25252C",
  success: "#4ADE80",
  "success-bg": "#12301E",
  warning: "#FBBF24",
  "warning-bg": "#33270D",
  danger: "#F87171",
  "danger-bg": "#381517",
  info: "#7DD3FC",
  "info-bg": "#0F2A3A",
};

interface AccentSet {
  brand: string;
  light: { dark: string; soft: string };
  dark: { dark: string; soft: string };
}

const ACCENT_SETS: Record<Accent, AccentSet> = {
  violet: { brand: "#6A54D8", light: { dark: "#4B36B8", soft: "#F1EEFD" }, dark: { dark: "#A99BF2", soft: "#2A2447" } },
  emerald: { brand: "#059669", light: { dark: "#047857", soft: "#E6F7F0" }, dark: { dark: "#6EE7B7", soft: "#10302A" } },
  navy: { brand: "#1E40AF", light: { dark: "#1E3A8A", soft: "#E8EEFC" }, dark: { dark: "#93B4FA", soft: "#16213F" } },
  rose: { brand: "#BE123C", light: { dark: "#9F1239", soft: "#FDEBF0" }, dark: { dark: "#FDA4B8", soft: "#3A1620" } },
  amber: { brand: "#B45309", light: { dark: "#92400E", soft: "#FFF1DC" }, dark: { dark: "#FCD34D", soft: "#3A2A10" } },
  cyan: { brand: "#0E7490", light: { dark: "#155E75", soft: "#E0F5FA" }, dark: { dark: "#67E8F9", soft: "#10303A" } },
};

export type ThemeColors = typeof LIGHT & {
  brand: string;
  "brand-dark": string;
  "brand-soft": string;
};

/** Current scheme: the saved choice, or the device setting when set to system. */
export function useScheme(): Scheme {
  const mode = useAppearanceStore((s) => s.mode);
  const device = useColorScheme();
  return mode === "system" ? (device === "dark" ? "dark" : "light") : mode;
}

/** Resolved palette for the active scheme and accent (hex values, for icons and style props). */
export function useThemeColors(): ThemeColors & { scheme: Scheme } {
  const scheme = useScheme();
  const accent = useAppearanceStore((s) => s.accent);
  return useMemo(() => {
    const set = ACCENT_SETS[accent];
    const tones = set[scheme];
    return {
      ...(scheme === "dark" ? DARK : LIGHT),
      brand: set.brand,
      "brand-dark": tones.dark,
      "brand-soft": tones.soft,
      scheme,
    };
  }, [scheme, accent]);
}

/** Tailwind variable map consumed by `VariableContextProvider`. */
export function useThemeVars(): Record<string, string> {
  const colors = useThemeColors();
  return useMemo(() => {
    const { scheme: _scheme, ...rest } = colors;
    return Object.fromEntries(Object.entries(rest).map(([k, v]) => [`--color-${k}`, v]));
  }, [colors]);
}

/** Variables overridden at runtime; Metro must not inline them. */
export const THEME_VARIABLES = [...Object.keys(LIGHT), "brand", "brand-dark", "brand-soft"].map(
  (k) => `--color-${k}`,
);
