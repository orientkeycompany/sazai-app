import { BlurView } from "expo-blur";
import { GlassView } from "expo-glass-effect";
import { type ReactNode } from "react";
import { StyleSheet, type StyleProp, View, type ViewStyle } from "react-native";

import { getGlassTier } from "@/core/ui/glassCapabilities";
import { cn } from "@/core/utils/cn";
import { useScheme } from "@/features/settings/theme";

export type GlassVariant = "card" | "pill" | "sheet" | "header-pill";

interface GlassSurfaceProps {
  children: ReactNode;
  variant?: GlassVariant;
  interactive?: boolean;
  tint?: string;
  containerClassName?: string;
  className?: string;
  style?: StyleProp<ViewStyle>;
}

const VARIANT_RADIUS_STYLE: Record<GlassVariant, ViewStyle> = {
  card: { borderRadius: 22 },
  pill: { borderRadius: 28 },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  "header-pill": { borderRadius: 20 },
};

const VARIANT_BORDER_STYLE: Record<GlassVariant, ViewStyle> = {
  card: { borderWidth: 1, borderColor: "rgba(226, 224, 236, 0.85)" },
  pill: { borderWidth: 1, borderColor: "rgba(255, 255, 255, 0.92)" },
  sheet: { borderTopWidth: 1, borderColor: "rgba(226, 224, 236, 0.85)" },
  "header-pill": { borderWidth: 1, borderColor: "rgba(255, 255, 255, 0.38)" },
};

const VARIANT_SHADOW: Record<GlassVariant, ViewStyle> = {
  card: {
    shadowColor: "#141026",
    shadowOpacity: 0.06,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  pill: {
    shadowColor: "#141026",
    shadowOpacity: 0.08,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  sheet: {
    shadowColor: "#141026",
    shadowOpacity: 0.14,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: -4 },
    elevation: 12,
  },
  "header-pill": {},
};

const FALLBACK_OVERLAY: Record<GlassVariant, string> = {
  card: "rgba(255, 255, 255, 0.96)",
  pill: "rgba(255, 255, 255, 0.94)",
  sheet: "rgba(255, 255, 255, 0.96)",
  "header-pill": "rgba(255, 255, 255, 0.18)",
};

const BLUR_OVERLAY: Record<GlassVariant, string> = {
  card: "rgba(255, 255, 255, 0.96)",
  pill: "rgba(255, 255, 255, 0.74)",
  sheet: "rgba(255, 255, 255, 0.9)",
  "header-pill": "rgba(255, 255, 255, 0.18)",
};

export function GlassSurface({
  children,
  variant = "card",
  interactive = false,
  tint,
  containerClassName,
  className,
  style,
}: GlassSurfaceProps) {
  const tier = getGlassTier();
  const dark = useScheme() === "dark";
  const tone = (value: string) =>
    dark && !value.includes("0.18")
      ? value.replace("255, 255, 255", "28, 28, 33").replace("226, 224, 236", "55, 54, 62")
      : value;
  const radiusStyle = VARIANT_RADIUS_STYLE[variant];
  const rawBorder = VARIANT_BORDER_STYLE[variant];
  const borderStyle = { ...rawBorder, ...(rawBorder.borderColor ? { borderColor: tone(String(rawBorder.borderColor)) } : {}) };
  const shadowStyle = VARIANT_SHADOW[variant];

  const isCard = variant === "card";
  const defaultGlassTint =
    tint ??
    (variant === "header-pill"
      ? "rgba(255, 255, 255, 0.18)"
      : dark
        ? "rgba(28, 28, 33, 0.82)"
        : "rgba(255, 255, 255, 0.82)");

  const renderBackground = () => {
    // Content cards stay crisp bright frosted white across all OS versions (Apple HIG)
    // so there is never muddy gray haze or purple bleed-through.
    if (isCard) {
      return (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: tint ?? tone(FALLBACK_OVERLAY.card) },
          ]}
        />
      );
    }

    if (tier === "ios-liquid-glass") {
      return (
        <GlassView
          pointerEvents="none"
          glassEffectStyle={dark ? "regular" : "clear"}
          isInteractive={interactive}
          tintColor={defaultGlassTint}
          style={StyleSheet.absoluteFill}
        />
      );
    }

    if (tier === "ios-blur" || tier === "android-blur") {
      return (
        <>
          <BlurView
            pointerEvents="none"
            intensity={
              variant === "header-pill"
                ? 28
                : tier === "ios-blur"
                  ? 65
                  : 40
            }
            tint={
              variant === "header-pill"
                ? "dark"
                : dark
                  ? "dark"
                  : tier === "ios-blur"
                    ? "systemUltraThinMaterialLight"
                    : "light"
            }
            experimentalBlurMethod={
              tier === "android-blur" ? "dimezisBlurView" : undefined
            }
            style={StyleSheet.absoluteFill}
          />
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundColor:
                  tint ??
                  (tier === "android-blur" && variant === "pill"
                    ? tone("rgba(255, 255, 255, 0.78)")
                    : tone(BLUR_OVERLAY[variant])),
              },
            ]}
          />
        </>
      );
    }

    if (tier === "web-glass") {
      return (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor:
                tint ??
                (variant === "pill"
                  ? tone("rgba(255, 255, 255, 0.84)")
                  : tone(BLUR_OVERLAY[variant])),
              backdropFilter: "blur(20px) saturate(180%)",
            } as unknown as ViewStyle,
          ]}
        />
      );
    }

    return (
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: tint ?? tone(FALLBACK_OVERLAY[variant]) },
        ]}
      />
    );
  };

  return (
    // Layout classes (flex-1, h-11, widths) must sit on the outer view or it collapses.
    // zIndex keeps the background behind the content: web paints absolute layers above in-flow children.
    <View style={[radiusStyle, shadowStyle, { zIndex: 0 }, style]} className={cn(containerClassName, className)}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, radiusStyle, borderStyle, { overflow: "hidden", zIndex: -1 }]}>
        {renderBackground()}
      </View>
      {children}
    </View>
  );
}
