import * as Haptics from "expo-haptics";
import { useThemeColors } from "@/features/settings/theme";
import { router } from "expo-router";
import {
  BarChart3,
  Home,
  MessageSquare,
  Newspaper,
  Settings,
  ShoppingBag,
} from "lucide-react-native";
import { Platform, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { cn } from "@/core/utils/cn";
import { useBadges } from "@/features/notifications/hooks";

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

const MAIN_TABS = new Set(["home", "inbox", "orders", "posts", "analytics"]);

function renderTabIcon(name: string, active: boolean, palette: { brand: string; faint: string }) {
  const color = active ? palette.brand : palette.faint;
  const strokeWidth = active ? 2.1 : 1.75;
  switch (name) {
    case "home":
      return <Home size={20} strokeWidth={strokeWidth} color={color} />;
    case "inbox":
      return <MessageSquare size={20} strokeWidth={strokeWidth} color={color} />;
    case "orders":
      return <ShoppingBag size={20} strokeWidth={strokeWidth} color={color} />;
    case "posts":
      return <Newspaper size={20} strokeWidth={strokeWidth} color={color} />;
    case "analytics":
      return <BarChart3 size={20} strokeWidth={strokeWidth} color={color} />;
    case "settings":
      return <Settings size={21} strokeWidth={strokeWidth} color={color} />;
    default:
      return null;
  }
}

export function FloatingTabBar({
  state,
  descriptors,
  navigation,
}: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const badges = useBadges();
  const countFor = (name: string) =>
    name === "inbox" ? badges?.waiting_conversations ?? 0 : name === "orders" ? badges?.pending_orders ?? 0 : 0;
  const mainRoutes = state.routes.filter((r) => MAIN_TABS.has(r.name));
  const settingsRoute = state.routes.find((r) => r.name === "settings");
  const settingsFocused = settingsRoute
    ? state.routes[state.index]?.key === settingsRoute.key
    : false;

  const pressRoute = (routeKey: string, routeName: string, isFocused: boolean) => {
    if (Platform.OS !== "web") {
      void Haptics.selectionAsync();
    }
    const event = navigation?.emit({
      type: "tabPress",
      target: routeKey,
      canPreventDefault: true,
    });
    if (!isFocused && !event?.defaultPrevented) {
      if (navigation?.navigate) {
        navigation.navigate(routeName);
      } else {
        router.navigate(`/(app)/(tabs)/${routeName}` as never);
      }
    }
  };

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 50,
        paddingBottom: Math.max(insets.bottom, 10),
      }}
      className="px-4"
    >
      <View
        pointerEvents="box-none"
        className="mx-auto w-full max-w-[440px] flex-row items-center gap-2.5"
      >
        <View
          style={{
            shadowColor: "#000000",
            shadowOpacity: 0.08,
            shadowRadius: 14,
            shadowOffset: { width: 0, height: 4 },
            elevation: 6,
          }}
          className="h-14 flex-1 flex-row items-center rounded-full border border-border/80 bg-surface/95 px-1.5"
        >
          {mainRoutes.map((route) => {
            const routeIndex = state.routes.findIndex((r) => r.key === route.key);
            const isFocused = state.index === routeIndex;
            const { options } = descriptors[route.key];
            const label =
              typeof options.tabBarLabel === "string"
                ? options.tabBarLabel
                : options.title ?? route.name;
            const count = countFor(route.name);

            return (
              <Pressable
                key={route.key}
                onPress={() => pressRoute(route.key, route.name, isFocused)}
                accessibilityRole="tab"
                accessibilityState={{ selected: isFocused }}
                accessibilityLabel={count > 0 ? `${label}, ${count}` : label}
                className={cn(
                  "h-11 flex-1 items-center justify-center rounded-full",
                  isFocused && "bg-brand-soft/80",
                )}
              >
                <View>
                  {renderTabIcon(route.name, isFocused, colors)}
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
                  className={cn(
                    "mt-0.5 text-[10px]",
                    isFocused
                      ? "font-sans-semibold text-brand"
                      : "font-sans-medium text-muted",
                  )}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {settingsRoute ? (
          <View
            style={{
              shadowColor: "#000000",
              shadowOpacity: 0.08,
              shadowRadius: 14,
              shadowOffset: { width: 0, height: 4 },
              elevation: 6,
            }}
            className="h-14 w-14 items-center justify-center rounded-full border border-border/80 bg-surface/95"
          >
            <Pressable
              onPress={() => {
                const idx = state.routes.findIndex(
                  (r) => r.key === settingsRoute.key,
                );
                pressRoute(
                  settingsRoute.key,
                  settingsRoute.name,
                  state.index === idx,
                );
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: settingsFocused }}
              accessibilityLabel={descriptors[settingsRoute.key]?.options.title ?? settingsRoute.name}
              className={cn(
                "h-11 w-11 items-center justify-center rounded-full",
                settingsFocused && "bg-brand-soft/80",
              )}
            >
              {renderTabIcon("settings", settingsFocused, colors)}
            </Pressable>
          </View>
        ) : null}
      </View>
    </View>
  );
}
