import { Stack } from "expo-router";

import { useThemeColors } from "@/features/settings/theme";

export default function AuthGroupLayout() {
  const colors = useThemeColors();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "slide_from_right",
        contentStyle: { backgroundColor: colors.page },
      }}
    >
      <Stack.Screen name="verify-email" options={{ gestureEnabled: false }} />
      <Stack.Screen name="two-factor" options={{ gestureEnabled: false }} />
      <Stack.Screen name="setup-workspace" options={{ gestureEnabled: false }} />
      <Stack.Screen name="social-onboarding" options={{ gestureEnabled: false }} />
    </Stack>
  );
}
