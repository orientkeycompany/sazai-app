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
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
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

const DOCK_ROUTES = ["home", "inbox", "orders", "posts", "analytics", "settings"];
const ICONS = { home: Home, inbox: MessageSquare, orders: ShoppingBag, posts: Newspaper, analytics: BarChart3, settings: Settings } as const;
const SPRING = { damping: 20, stiffness: 240 } as const;

interface Slot {
  x: number;
  w: number;
}

export function FloatingTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const colors = useThemeColors();
  const reduced = useReducedMotion();
  const badges = useBadges();
  const countFor = (name: string) =>
    name === "inbox" ? badges?.waiting_conversations ?? 0 : name === "orders" ? badges?.pending_orders ?? 0 : 0;
  const routes = DOCK_ROUTES.flatMap((name) => state.routes.filter((r) => r.name === name));
  const activeKey = state.routes[state.index]?.key;
  const activeSlot = routes.findIndex((r) => r.key === activeKey);

  const [slots, setSlots] = useState<Record<number, Slot>>({});
  const lensX = useSharedValue(0);
  const lensW = useSharedValue(0);
  const bottom = Math.max(insets.bottom, 10);
  // Short landscape viewports get a slimmer dock.
  const height = windowHeight < 420 ? 50 : DOCK_HEIGHT;

  useEffect(() => {
    const slot = slots[activeSlot];
    if (!slot) return;
    if (lensW.value === 0 || reduced) {
      lensX.value = slot.x;
      lensW.value = slot.w;
    } else {
      lensX.value = withSpring(slot.x, SPRING);
      lensW.value = withSpring(slot.w, SPRING);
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
  const dockStyle = useAnimatedStyle(() => ({
    opacity: withTiming(1 - dockHidden.value, { duration: 200 }),
    transform: [{ translateY: withTiming(dockHidden.value * (DOCK_HEIGHT + bottom + 24), { duration: 200 }) }],
  }));

  const measure = useCallback((i: number, x: number, w: number) => {
    setSlots((prev) => (prev[i]?.x === x && prev[i]?.w === w ? prev : { ...prev, [i]: { x, w } }));
  }, []);

  const pressRoute = (routeKey: string, routeName: string, isFocused: boolean) => {
    if (Platform.OS !== "web") void Haptics.selectionAsync();
    const event = navigation?.emit({ type: "tabPress", target: routeKey, canPreventDefault: true });
    if (!isFocused && !event?.defaultPrevented) {
      if (navigation?.navigate) navigation.navigate(routeName);
      else router.navigate(`/(app)/(tabs)/${routeName}` as never);
    }
  };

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
      <GlassSurface variant="pill" interactive className="mx-auto w-full max-w-[440px]">
        <View style={{ height }} className="flex-row items-center px-1.5 py-1">
          {/* Slot x/width come from layout, so the lens is correct in LTR and RTL. */}
          <Animated.View
            pointerEvents="none"
            style={[
              { position: "absolute", top: 4, bottom: 4, left: 0, borderRadius: 999, backgroundColor: `${colors.brand}24` },
              lensStyle,
            ]}
          />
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
                className="h-full min-w-0 flex-1 items-center justify-center"
              >
                <View>
                  <Icon size={20} strokeWidth={1.75} color={isFocused ? colors.brand : colors.muted} />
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
                    isFocused ? "font-sans-semibold text-brand" : "font-sans-medium text-muted",
                  )}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </GlassSurface>
    </Animated.View>
  );
}
