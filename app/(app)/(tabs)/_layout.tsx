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
      tabBar={(props) => (
        <FloatingTabBar
          state={props.state}
          descriptors={props.descriptors}
          navigation={"navigation" in props ? (props.navigation as never) : undefined}
        />
      )}
      screenOptions={{
        headerShown: false,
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
