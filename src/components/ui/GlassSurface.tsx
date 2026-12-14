import { BlurView } from "expo-blur";
import { GlassView } from "expo-glass-effect";
import { useEffect, useState, type ReactNode } from "react";
import { AccessibilityInfo, Platform, StyleSheet, type StyleProp, View, type ViewStyle } from "react-native";

import { getGlassTier } from "@/core/ui/glassCapabilities";
import { cn } from "@/core/utils/cn";
import { useScheme } from "@/features/settings/theme";

export type GlassVariant = "card" | "pill" | "sheet" | "header-pill";

interface GlassSurfaceProps {
  children: ReactNode;
  variant?: GlassVariant;
  interactive?: boolean;
  /** Overrides the variant's corner radius. */
  radius?: number;
  tint?: string;
  containerClassName?: string;
  className?: string;
  style?: StyleProp<ViewStyle>;
}

const RADIUS: Record<GlassVariant, ViewStyle> = {
  card: { borderRadius: 22 },
  pill: { borderRadius: 28 },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  "header-pill": { borderRadius: 20 },
};

interface Palette {
  fill: string;
  rim: string;
  edge: string;
  highlight: string;
}

// Header pills sit on the brand gradient, so they stay white-on-translucent in both schemes.
function paletteFor(variant: GlassVariant, dark: boolean): Palette {
  if (variant === "header-pill") {
    return {
      fill: "rgba(255, 255, 255, 0.16)",
      rim: "rgba(255, 255, 255, 0.55)",
      edge: "rgba(255, 255, 255, 0.22)",
      highlight: "rgba(255, 255, 255, 0.1)",
    };
  }
  if (variant === "card") {
    return dark
      ? { fill: "rgb(28, 28, 33)", rim: "rgb(55, 54, 62)", edge: "rgb(55, 54, 62)", highlight: "transparent" }
      : { fill: "rgb(255, 255, 255)", rim: "rgb(229, 229, 234)", edge: "rgb(229, 229, 234)", highlight: "transparent" };
  }
  return dark
    ? { fill: "rgba(28, 28, 33, 0.78)", rim: "rgba(255, 255, 255, 0.22)", edge: "rgba(255, 255, 255, 0.08)", highlight: "rgba(255, 255, 255, 0.05)" }
    : { fill: "rgba(255, 255, 255, 0.72)", rim: "rgba(255, 255, 255, 0.95)", edge: "rgba(205, 202, 222, 0.7)", highlight: "rgba(255, 255, 255, 0.45)" };
}

/** True when the OS asks for reduced transparency (iOS). */
function useReduceTransparency(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (Platform.OS !== "ios") return;
    let live = true;
    void AccessibilityInfo.isReduceTransparencyEnabled().then((v) => live && setReduced(v));
    const sub = AccessibilityInfo.addEventListener("reduceTransparencyChanged", setReduced);
    return () => {
      live = false;
      sub.remove();
    };
  }, []);
  return reduced;
}

/** Specular frost: base fill plus a soft top highlight, no blur layer. */
function FrostFallback({ palette, tint }: { palette: Palette; tint?: string }) {
  return (
    <>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: tint ?? palette.fill }]} />
      {palette.highlight !== "transparent" ? (
        <View
          pointerEvents="none"
          style={{ position: "absolute", top: 0, start: 0, end: 0, height: "48%", backgroundColor: palette.highlight }}
        />
      ) : null}
    </>
  );
}

/**
 * Glass chrome for floating controls (dock, header pills, sheets); never under list rows.
 * No shadow or elevation is painted beneath it: separation comes from the specular rim and tonal contrast.
 */
export function GlassSurface({
  children,
  variant = "card",
  interactive = false,
  radius: radiusOverride,
  tint,
  containerClassName,
  className,
  style,
}: GlassSurfaceProps) {
  const tier = getGlassTier();
  const dark = useScheme() === "dark";
  const reducedTransparency = useReduceTransparency();
  const palette = paletteFor(variant, dark);
  const radius = radiusOverride != null ? { borderRadius: radiusOverride } : RADIUS[variant];
  const border: ViewStyle =
    variant === "sheet"
      ? { borderTopWidth: 1, borderTopColor: palette.rim }
      : { borderWidth: 1, borderColor: palette.edge, borderTopColor: palette.rim };

  const renderBackground = () => {
    if (variant === "card" || reducedTransparency) return <FrostFallback palette={palette} tint={tint} />;

    if (tier === "ios-liquid-glass") {
      return (
        <GlassView
          pointerEvents="none"
          glassEffectStyle={dark || variant === "header-pill" ? "regular" : "clear"}
          isInteractive={interactive}
          tintColor={tint ?? palette.fill}
          style={StyleSheet.absoluteFill}
        />
      );
    }

    if (tier === "ios-blur" || tier === "android-blur") {
      return (
        <>
          <BlurView
            pointerEvents="none"
            intensity={variant === "header-pill" ? 28 : tier === "ios-blur" ? 60 : 40}
            tint={variant === "header-pill" ? "dark" : dark ? "dark" : tier === "ios-blur" ? "systemUltraThinMaterialLight" : "light"}
            experimentalBlurMethod={tier === "android-blur" ? "dimezisBlurView" : undefined}
            style={StyleSheet.absoluteFill}
          />
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: tint ?? palette.fill }]} />
        </>
      );
    }

    if (tier === "web-glass") {
      return (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: tint ?? palette.fill, backdropFilter: "blur(20px) saturate(180%)" } as unknown as ViewStyle,
          ]}
        />
      );
    }

    return <FrostFallback palette={palette} tint={tint} />;
  };

  return (
    // Layout classes (flex-1, h-11, widths) sit on the outer view or it collapses; zIndex keeps the background behind children on web.
    <View style={[radius, { zIndex: 0 }, style]} className={cn(containerClassName, className)}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, radius, border, { overflow: "hidden", zIndex: -1 }]}>
        {renderBackground()}
      </View>
      {children}
    </View>
  );
}
