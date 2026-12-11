import { Stack } from "expo-router";

import { useThemeColors } from "@/features/settings/theme";

export default function AppGroupLayout() {
  const colors = useThemeColors();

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
    </Stack>
  );
}
