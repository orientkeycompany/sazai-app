import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import {
  BarChart3,
  Home,
  MessageSquare,
  Newspaper,
  Settings,
  ShoppingBag,
} from "lucide-react-native";
import { useEffect, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View, type ViewStyle } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import Animated, {
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GlassSurface } from "@/components/ui/GlassSurface";
import { getGlassTier } from "@/core/ui/glassCapabilities";
import { dockHidden, DOCK_HEIGHT } from "@/core/ui/dockScroll";
import { cn } from "@/core/utils/cn";
import { useBadges } from "@/features/notifications/hooks";
import { useThemeColors } from "@/features/settings/theme";

interface TabRoute {
  key: string;
  name: string;
}

interface BottomTabBarProps {
  state: {
    index: number;
    routes: TabRoute[];
  };
  descriptors: Record<
    string,
    {
      options: {
        title?: string;
        tabBarLabel?: unknown;
      };
    }
  >;
  navigation?: {
    emit: (event: {
      type: "tabPress";
      target: string;
      canPreventDefault: boolean;
    }) => { defaultPrevented: boolean };
    navigate: (name: string) => void;
  };
}

const MAIN_ROUTES = ["home", "inbox", "orders", "posts", "analytics"];
const ICONS = { home: Home, inbox: MessageSquare, orders: ShoppingBag, posts: Newspaper, analytics: BarChart3, settings: Settings } as const;

// Native iOS 26 glass has its own separation, and Android elevation paints a box behind translucent views,
// so a soft shadow is only used on iOS blur and web, on a wrapper with the same radius as the glass.
const shadow = (dark: boolean) =>
  getGlassTier() === "ios-blur"
    ? { shadowColor: "#13111C", shadowOpacity: dark ? 0.35 : 0.08, shadowRadius: 16, shadowOffset: { width: 0, height: 6 } }
    : Platform.OS === "web"
      ? ({ boxShadow: `0 6px 16px rgba(19, 17, 28, ${dark ? 0.35 : 0.1})` } as ViewStyle)
      : undefined;

export function FloatingTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const colors = useThemeColors();
  const dark = colors.scheme === "dark";
  const badges = useBadges();
  const countFor = (name: string) =>
    name === "inbox" ? badges?.waiting_conversations ?? 0 : name === "orders" ? badges?.pending_orders ?? 0 : 0;
  const routes = MAIN_ROUTES.flatMap((name) => state.routes.filter((r) => r.name === name));
  const settingsRoute = state.routes.find((r) => r.name === "settings");
  const activeKey = state.routes[state.index]?.key;

  const bottom = Math.max(insets.bottom, 10);
  // Short landscape viewports get a slimmer dock.
  const height = windowHeight < 420 ? 50 : DOCK_HEIGHT;
  // react-native-svg on iOS does not redraw a percentage-sized canvas when its view resizes (an iPad rotation left
  // the fade at the old width), so the fade is drawn at its measured size and redrawn when that size changes.
  const [fade, setFade] = useState({ width: 0, height: 0 });
  
  // A tab change always reveals the dock.
  useEffect(() => {
    dockHidden.value = 0;
  }, [state.index]);

  const dockStyle = useAnimatedStyle(() => ({
    // Opacity 0 on a parent stops native glass from rendering, so it never reaches 0.
    opacity: withTiming(1 - dockHidden.value * 0.99, { duration: 200 }),
    transform: [{ translateY: withTiming(dockHidden.value * (DOCK_HEIGHT + bottom + 24), { duration: 200 }) }],
  }));

  const pressRoute = (routeKey: string, routeName: string, isFocused: boolean) => {
    if (Platform.OS !== "web") void Haptics.selectionAsync();
    const event = navigation?.emit({ type: "tabPress", target: routeKey, canPreventDefault: true });
    if (!isFocused && !event?.defaultPrevented) {
      if (navigation?.navigate) navigation.navigate(routeName);
      else router.navigate(`/(app)/(tabs)/${routeName}` as never);
    }
  };

  const settingsActive = settingsRoute?.key === activeKey;

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        {
          position: "absolute",
          start: 0,
          end: 0,
          bottom: 0,
          zIndex: 50,
          paddingBottom: bottom,
          paddingStart: Math.max(16, insets.left),
          paddingEnd: Math.max(16, insets.right),
        },
        dockStyle,
      ]}
    >
      {/* Fade behind the dock so scrolled content never shows in the gaps or collides with the icons. */}
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { top: -24 }]}
        onLayout={(e) => {
          const { width, height: h } = e.nativeEvent.layout;
          if (width !== fade.width || h !== fade.height) setFade({ width, height: h });
        }}
      >
        {fade.width > 0 ? (
          <Svg key={`${fade.width}x${fade.height}`} width={fade.width} height={fade.height}>
            <Defs>
              <LinearGradient id="sazDockFade" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={colors.page} stopOpacity={0} />
                <Stop offset="0.55" stopColor={colors.page} stopOpacity={0.92} />
                <Stop offset="1" stopColor={colors.page} stopOpacity={1} />
              </LinearGradient>
            </Defs>
            <Rect width={fade.width} height={fade.height} fill="url(#sazDockFade)" />
          </Svg>
        ) : null}
      </View>
      <View pointerEvents="box-none" style={{ marginHorizontal: "auto", width: "100%", maxWidth: 440, flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 2, backgroundColor: "transparent", overflow: "visible" }}>
        <View style={[{ flex: 1, borderRadius: height / 2, borderCurve: "circular" }, shadow(dark)]}>
          <GlassSurface variant="pill" radius={height / 2} interactive>
            <View style={{ height }} className="flex-row items-center px-1.5">
              {routes.map((route) => {
                const isFocused = route.key === activeKey;
                const { options } = descriptors[route.key];
                const label = typeof options.tabBarLabel === "string" ? options.tabBarLabel : options.title ?? route.name;
                const count = countFor(route.name);
                const Icon = ICONS[route.name as keyof typeof ICONS];
                return (
                  <Pressable
                    key={route.key}
                    onPress={() => pressRoute(route.key, route.name, isFocused)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: isFocused }}
                    accessibilityLabel={count > 0 ? `${label}, ${count}` : label}
                    style={{ zIndex: 2 }}
                    className="h-full min-w-0 flex-1 items-center justify-center"
                  >
                    <View>
                      <Icon size={20} strokeWidth={isFocused ? 2.5 : 1.75} color={isFocused ? colors['brand-dark'] : colors.muted} />
                      {count > 0 ? (
                        <View
                          style={{ borderColor: colors.surface, backgroundColor: "#B91C1C" }}
                          className="absolute -end-3 -top-2 h-[18px] min-w-[18px] items-center justify-center rounded-full border-[1.5px] px-1"
                        >
                          <Text style={{ fontVariant: ["tabular-nums"], textAlign: "center", textAlignVertical: "center", includeFontPadding: false }} className="font-num-semibold text-[10px] leading-[15px] text-white">
                            {count > 99 ? "99+" : count}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <Text

                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.7}
                      className={cn(
                        "mt-0.5 px-0.5 text-[11px] leading-[16px]",
                        isFocused ? "font-sans-bold text-brand-dark" : "font-sans-medium text-muted",
                      )}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </GlassSurface>
        </View>

        {settingsRoute ? (
          <View collapsable={false} style={[{ width: height, height, borderRadius: height / 2, borderCurve: "circular" }, shadow(dark)]}>
            <GlassSurface variant="pill" radius={height / 2} interactive>
              <Pressable
                onPress={() => pressRoute(settingsRoute.key, settingsRoute.name, settingsActive)}
                accessibilityRole="tab"
                accessibilityState={{ selected: settingsActive }}
                accessibilityLabel={descriptors[settingsRoute.key]?.options.title ?? settingsRoute.name}
                style={{
                  width: height,
                  height,
                  zIndex: 2,
                  borderRadius: height / 2,
                  borderCurve: "circular",
                }}
                className="items-center justify-center"
              >
                <Settings size={21} strokeWidth={settingsActive ? 2.5 : 1.75} color={settingsActive ? colors['brand-dark'] : colors.muted} />
              </Pressable>
            </GlassSurface>
          </View>
        ) : null}
      </View>
    </Animated.View>
  );
}
