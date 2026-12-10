import { Stack } from "expo-router";

export default function AuthGroupLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "slide_from_right",
        contentStyle: { backgroundColor: "#FFFFFF" },
      }}
    >
      <Stack.Screen name="verify-email" options={{ gestureEnabled: false }} />
      <Stack.Screen name="two-factor" options={{ gestureEnabled: false }} />
      <Stack.Screen name="setup-workspace" options={{ gestureEnabled: false }} />
      <Stack.Screen name="social-onboarding" options={{ gestureEnabled: false }} />
    </Stack>
  );
}
