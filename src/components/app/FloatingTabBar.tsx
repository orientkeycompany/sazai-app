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
import { useCallback, useEffect, useState } from "react";
import { Platform, Pressable, Text, useWindowDimensions, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GlassSurface } from "@/components/ui/GlassSurface";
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
const SLIDE = { duration: 180, easing: Easing.out(Easing.cubic) } as const;
const ICONS = { home: Home, inbox: MessageSquare, orders: ShoppingBag, posts: Newspaper, analytics: BarChart3, settings: Settings } as const;

interface Slot {
  x: number;
  w: number;
}

// Soft outer shadow lives on a non-clipped wrapper; iOS only, since Android elevation hazes translucent glass.
const shadow = (dark: boolean) =>
  Platform.OS === "ios"
    ? { shadowColor: "#13111C", shadowOpacity: dark ? 0.35 : 0.08, shadowRadius: 16, shadowOffset: { width: 0, height: 6 } }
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
  const activeSlot = routes.findIndex((r) => r.key === activeKey);

  const reduced = useReducedMotion();
  // Slots are measured inside the 5-tab pill only, so the lens can never reach the Settings circle.
  const [slots, setSlots] = useState<Record<number, Slot>>({});
  const lensX = useSharedValue(0);
  const lensW = useSharedValue(0);
  const bottom = Math.max(insets.bottom, 10);
  // Short landscape viewports get a slimmer dock.
  const height = windowHeight < 420 ? 50 : DOCK_HEIGHT;
  const lensHeight = height - 8;
  
  useEffect(() => {
    const slot = slots[activeSlot];
    if (!slot) {
      lensW.value = 0;
      return;
    }
    const x = slot.x + 4;
    const w = Math.max(0, slot.w - 8);
    if (lensW.value === 0 || reduced) {
      lensX.value = x;
      lensW.value = w;
    } else {
      lensX.value = withTiming(x, SLIDE);
      lensW.value = withTiming(w, SLIDE);
    }
  }, [activeSlot, slots, reduced, lensX, lensW]);

  // A tab change always reveals the dock.
  useEffect(() => {
    dockHidden.value = 0;
  }, [state.index]);

  const lensStyle = useAnimatedStyle(() => ({
    width: lensW.value,
    opacity: lensW.value > 0 ? 1 : 0,
    transform: [{ translateX: lensX.value }],
  }));
  const measure = useCallback((i: number, x: number, w: number) => {
    setSlots((prev) => (prev[i]?.x === x && prev[i]?.w === w ? prev : { ...prev, [i]: { x, w } }));
  }, []);
  const lensFill = dark ? "rgba(106, 84, 216, 0.26)" : "rgba(106, 84, 216, 0.14)";
  const lensBorder = dark ? "rgba(139, 124, 246, 0.32)" : "rgba(106, 84, 216, 0.20)";
  const dockStyle = useAnimatedStyle(() => ({
    opacity: withTiming(1 - dockHidden.value, { duration: 200 }),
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
      <View pointerEvents="box-none" className="mx-auto w-full max-w-[440px] flex-row items-center gap-2.5">
        <View style={[{ flex: 1, borderRadius: height / 2 }, shadow(dark)]}>
          <GlassSurface variant="pill" radius={height / 2} interactive>
            <View style={{ height }} className="flex-row items-center px-1.5">
              <View
                pointerEvents="none"
                style={{ position: "absolute", top: 0, bottom: 0, start: 0, end: 0, borderRadius: height / 2, borderCurve: "circular", overflow: "hidden", zIndex: 1 }}
              >
                <Animated.View
                  style={[
                    { position: "absolute", top: 4, left: 0, height: lensHeight, borderRadius: lensHeight / 2, borderCurve: "circular", borderWidth: 1, borderColor: lensBorder, backgroundColor: lensFill },
                    lensStyle,
                  ]}
                />
              </View>
              {routes.map((route, i) => {
                const isFocused = route.key === activeKey;
                const { options } = descriptors[route.key];
                const label = typeof options.tabBarLabel === "string" ? options.tabBarLabel : options.title ?? route.name;
                const count = countFor(route.name);
                const Icon = ICONS[route.name as keyof typeof ICONS];
                return (
                  <Pressable
                    key={route.key}
                    onLayout={(e) => measure(i, e.nativeEvent.layout.x, e.nativeEvent.layout.width)}
                    onPress={() => pressRoute(route.key, route.name, isFocused)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: isFocused }}
                    accessibilityLabel={count > 0 ? `${label}, ${count}` : label}
                    style={{ zIndex: 2 }}
                    className="h-full min-w-0 flex-1 items-center justify-center"
                  >
                    <View>
                      <Icon size={20} strokeWidth={isFocused ? 2.5 : 1.75} color={isFocused ? colors.brand : colors.muted} />
                      {count > 0 ? (
                        <View
                          style={{ borderColor: colors.surface }}
                          className="absolute -end-3 -top-2 h-[18px] min-w-[18px] items-center justify-center rounded-full border-[1.5px] bg-danger px-1"
                        >
                          <Text style={{ fontVariant: ["tabular-nums"] }} className="font-num-semibold text-[10px] leading-[12px] text-white">
                            {count > 99 ? "99+" : count}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <Text
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.85}
                      className={cn(
                        "mt-0.5 px-0.5 text-[11px] leading-[16px]",
                        isFocused ? "font-sans-bold text-brand" : "font-sans-medium text-muted",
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
                  borderWidth: settingsActive ? 1 : 0,
                  borderColor: lensBorder,
                  backgroundColor: settingsActive ? lensFill : undefined,
                }}
                className="items-center justify-center"
              >
                <Settings size={21} strokeWidth={settingsActive ? 2.5 : 1.75} color={settingsActive ? colors.brand : colors.muted} />
              </Pressable>
            </GlassSurface>
          </View>
        ) : null}
      </View>
    </Animated.View>
  );
}
