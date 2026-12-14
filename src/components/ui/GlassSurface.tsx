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
  /** `on-brand` is the white-on-translucent look for glass sitting on brand-colored surfaces. */
  tone?: "default" | "on-brand";
  /** Overrides the variant's corner radius. */
  radius?: number;
  tint?: string;
  containerClassName?: string;
  className?: string;
  style?: StyleProp<ViewStyle>;
}

const RADIUS: Record<GlassVariant, ViewStyle> = {
  card: { borderRadius: 22, borderCurve: "circular" },
  pill: { borderRadius: 28, borderCurve: "circular" },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, borderCurve: "circular" },
  "header-pill": { borderRadius: 20, borderCurve: "circular" },
};

interface Palette {
  fill: string;
  rim: string;
  edge: string;
  highlight: string;
}

// Header pills sit on the brand gradient, so they stay white-on-translucent in both schemes.
function paletteFor(variant: GlassVariant, dark: boolean, onBrand: boolean): Palette {
  if (variant === "header-pill" || onBrand) {
    return {
      fill: "rgba(255, 255, 255, 0.16)",
      rim: "rgba(255, 255, 255, 0.28)",
      edge: "rgba(255, 255, 255, 0.28)",
      highlight: "transparent",
    };
  }
  if (variant === "card") {
    return dark
      ? { fill: "rgb(28, 28, 33)", rim: "rgb(55, 54, 62)", edge: "rgb(55, 54, 62)", highlight: "transparent" }
      : { fill: "rgb(255, 255, 255)", rim: "rgb(226, 224, 236)", edge: "rgb(226, 224, 236)", highlight: "transparent" };
  }
  if (variant === "sheet") {
    return dark
      ? { fill: "rgba(28, 28, 33, 0.98)", rim: "rgba(255, 255, 255, 0.14)", edge: "rgba(255, 255, 255, 0.14)", highlight: "transparent" }
      : { fill: "rgba(255, 255, 255, 0.99)", rim: "rgba(19, 17, 28, 0.10)", edge: "rgba(19, 17, 28, 0.10)", highlight: "transparent" };
  }
  return dark
    ? { fill: "rgba(24, 24, 31, 0.92)", rim: "rgba(255, 255, 255, 0.14)", edge: "rgba(255, 255, 255, 0.14)", highlight: "rgba(255, 255, 255, 0.04)" }
    : { fill: "rgba(255, 255, 255, 0.95)", rim: "rgba(19, 17, 28, 0.14)", edge: "rgba(19, 17, 28, 0.14)", highlight: "rgba(255, 255, 255, 0.5)" };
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
  tone = "default",
  tint,
  containerClassName,
  className,
  style,
}: GlassSurfaceProps) {
  const tier = getGlassTier();
  const dark = useScheme() === "dark";
  const reducedTransparency = useReduceTransparency();
  const palette = paletteFor(variant, dark, tone === "on-brand");
  const radius = radiusOverride != null ? { borderRadius: radiusOverride, borderCurve: "circular" as const } : RADIUS[variant];
  // Native glass/blur layers can ignore a parent's overflow clip, so they carry the same radius inline.
  const fill = [StyleSheet.absoluteFill, radius, { overflow: "hidden" as const }];
  const border: ViewStyle =
    variant === "sheet" && radiusOverride == null
      ? { borderTopWidth: 1, borderTopColor: palette.rim }
      : { borderWidth: 1, borderColor: palette.edge, borderTopColor: palette.rim };

  const renderBackground = () => {
    // On-brand glass skips GlassView/BlurView: native glass washes out over brand colors and squircles small circles.
    // Sheets and dialogs hold text and lists, so they stay near-solid instead of live glass.
    if (variant === "card" || variant === "sheet" || variant === "header-pill" || tone === "on-brand" || reducedTransparency) return <FrostFallback palette={palette} tint={tint} />;

    if (tier === "ios-liquid-glass") {
      return (
        <GlassView
          pointerEvents="none"
          // Regular style keeps text legible; colorScheme follows the in-app theme, not the device; only a faint tint so the glass is not washed out.
          glassEffectStyle="regular"
          colorScheme={dark ? "dark" : "light"}
          isInteractive={interactive}
          tintColor={dark ? "rgba(24, 24, 31, 0.4)" : "rgba(255, 255, 255, 0.45)"}
          style={fill}
        />
      );
    }

    // Android blur ignores rounded clipping and bleeds a rectangle, so Android uses a frosted fill instead.
    if (tier === "ios-blur") {
      return (
        <>
          <BlurView
            pointerEvents="none"
            intensity={60}
            tint={dark ? "dark" : "systemUltraThinMaterialLight"}
            style={fill}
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
    <View collapsable={false} style={[radius, { zIndex: 0 }, style]} className={cn(containerClassName, className)}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, radius, border, { overflow: "hidden", zIndex: -1 }]}>
        {renderBackground()}
      </View>
      {children}
    </View>
  );
}
