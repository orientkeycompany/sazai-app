import { Tabs } from "expo-router";
import { useTranslation } from "react-i18next";

import { useThemeColors } from "@/features/settings/theme";
import { FloatingTabBar } from "@/components/app/FloatingTabBar";

export default function AppTabsLayout() {
  const { t } = useTranslation();
  const colors = useThemeColors();

  return (
    <Tabs
      backBehavior="history"
      detachInactiveScreens={false}
      tabBar={(props) => (
        <FloatingTabBar
          state={props.state}
          descriptors={props.descriptors}
          navigation={"navigation" in props ? (props.navigation as never) : undefined}
        />
      )}
      screenOptions={{
        headerShown: false,
        // Eager mount: a lazy first visit shows the Home layer while the new tab mounts.
        lazy: false,
        freezeOnBlur: true,
        sceneStyle: { backgroundColor: colors.page },
      }}
    >
      <Tabs.Screen name="home" options={{ title: t("tabHome") }} />
      <Tabs.Screen name="inbox" options={{ title: t("tabInbox") }} />
      <Tabs.Screen name="orders" options={{ title: t("tabOrders") }} />
      <Tabs.Screen name="posts" options={{ title: t("tabPosts") }} />
      <Tabs.Screen name="analytics" options={{ title: t("tabAnalytics") }} />
      <Tabs.Screen name="settings" options={{ title: t("tabSettings") }} />
    </Tabs>
  );
}
