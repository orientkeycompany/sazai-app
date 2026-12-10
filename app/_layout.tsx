import "../global.css";
import "@/l10n/i18n";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { Slot, router, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { SplashView } from "@/components/ui/SplashView";
import { ToastHost } from "@/components/ui/ToastHost";
import { findLanguage } from "@/l10n/languages";
import { useSessionStore } from "@/state/sessionStore";

void SplashScreen.preventAutoHideAsync();
void SystemUI.setBackgroundColorAsync("#0D0A1A");

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 5 * 60_000,
      gcTime: 30 * 60_000,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
    },
  },
});

function RootNavigator() {
  const { i18n } = useTranslation();
  const isRtl = findLanguage(i18n.language).rtl;
  const segments = useSegments();
  const status = useSessionStore((s) => s.status);
  const user = useSessionStore((s) => s.user);
  const pendingChallenge = useSessionStore((s) => s.pendingChallenge);
  const bootstrap = useSessionStore((s) => s.bootstrap);
  const [minSplashDone, setMinSplashDone] = useState(false);

  const [fontsLoaded] = useFonts({
    "Vazirmatn-Regular": require("../assets/fonts/Vazirmatn-Regular.ttf"),
    "Vazirmatn-Medium": require("../assets/fonts/Vazirmatn-Medium.ttf"),
    "Vazirmatn-SemiBold": require("../assets/fonts/Vazirmatn-SemiBold.ttf"),
    "Vazirmatn-Bold": require("../assets/fonts/Vazirmatn-Bold.ttf"),
    "Vazirmatn-ExtraBold": require("../assets/fonts/Vazirmatn-ExtraBold.ttf"),
    "Geist-Regular": require("../assets/fonts/Geist-Regular.ttf"),
    "Geist-Medium": require("../assets/fonts/Geist-Medium.ttf"),
    "Geist-SemiBold": require("../assets/fonts/Geist-SemiBold.ttf"),
    "Geist-Bold": require("../assets/fonts/Geist-Bold.ttf"),
  });

  useEffect(() => {
    void SplashScreen.hideAsync();
    void bootstrap();
    const timer = setTimeout(() => setMinSplashDone(true), 950);
    return () => clearTimeout(timer);
  }, [bootstrap]);

  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.documentElement.dir = isRtl ? "rtl" : "ltr";
    }
  }, [isRtl]);

  const ready = fontsLoaded && status !== "booting" && minSplashDone;

  useEffect(() => {
    if (!ready) return;
    void SystemUI.setBackgroundColorAsync("#FFFFFF");

    const segmentList = segments as string[];
    const firstSegment = segmentList[0];
    const secondSegment = segmentList[1];
    const inAuthGroup = firstSegment === "(auth)";
    const inAppGroup = firstSegment === "(app)";

    if (status === "unauthenticated") {
      if (pendingChallenge) {
        if (!inAuthGroup || secondSegment !== "two-factor") {
          router.replace("/(auth)/two-factor");
        }
        return;
      }
      if (!inAuthGroup) {
        router.replace("/(auth)/login");
      }
      return;
    }

    if (status === "authenticated" && user) {
      if (!user.email_verified) {
        if (!inAuthGroup || secondSegment !== "verify-email") {
          router.replace("/(auth)/verify-email");
        }
        return;
      }
      if (user.workspace_setup_required || user.workspace_id == null) {
        if (!inAuthGroup || secondSegment !== "setup-workspace") {
          router.replace("/(auth)/setup-workspace");
        }
        return;
      }
      if (!inAppGroup) {
        router.replace("/(app)/home");
      }
    }
  }, [pendingChallenge, ready, segments, status, user]);

  if (!ready) {
    return <SplashView />;
  }

  return (
    <View style={{ flex: 1, direction: isRtl ? "rtl" : "ltr" }}>
      <StatusBar style="dark" />
      <Slot />
      <ToastHost />
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <RootNavigator />
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
