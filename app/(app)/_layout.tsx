import { Stack } from "expo-router";

import { useInboxRealtime } from "@/data/realtime/inboxRealtime";
import { useAppPresence, usePushTaps } from "@/features/notifications/hooks";
import { useThemeColors } from "@/features/settings/theme";
import { useWidgetSync } from "@/features/widget/useWidgetSync";

export default function AppGroupLayout() {
  const colors = useThemeColors();
  useWidgetSync();
  useAppPresence();
  usePushTaps();
  useInboxRealtime();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "slide_from_right",
        contentStyle: { backgroundColor: colors.page },
      }}
    >
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="workspace-new" />
      <Stack.Screen name="workspace-edit" />
      <Stack.Screen name="security" />
      <Stack.Screen name="notifications" />
      <Stack.Screen name="chat/[id]" />
      <Stack.Screen name="orders/[id]" />
      <Stack.Screen name="products/index" />
      <Stack.Screen name="stores/index" />
      <Stack.Screen name="knowledge" />
      <Stack.Screen name="ai-settings" />
      <Stack.Screen name="test-ai" />
      <Stack.Screen name="automations/index" />
      <Stack.Screen name="automations/builder" />
      <Stack.Screen name="channels/index" />
      <Stack.Screen name="contacts/index" />
      <Stack.Screen name="campaigns/index" />
      <Stack.Screen name="campaigns/create" />
      <Stack.Screen name="campaigns/[id]" />
      <Stack.Screen name="tickets/index" />
      <Stack.Screen name="tickets/[id]" />
    </Stack>
  );
}
