import { Stack } from "expo-router";

export default function AppGroupLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "slide_from_right",
        contentStyle: { backgroundColor: "#FFFFFF" },
      }}
    >
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="workspace-new" />
      <Stack.Screen name="workspace-edit" />
      <Stack.Screen name="security" />
    </Stack>
  );
}
