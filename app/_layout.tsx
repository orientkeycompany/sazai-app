import "../global.css";
import "@/l10n/i18n";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { DarkTheme, DefaultTheme, Slot, ThemeProvider, router, usePathname, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, StyleSheet, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { VariableContextProvider } from "nativewind";
import { SplashView } from "@/components/ui/SplashView";
import { useScheme, useThemeColors, useThemeVars } from "@/features/settings/theme";
import { hydrateAppearance } from "@/features/settings/appearanceStore";
import { registerWidget } from "@/features/widget/useWidgetSync";
import { shouldRedirectToLogin } from "@/features/auth/signedOutRoute";
import { useOnboardingStore } from "@/state/onboardingStore";
import { AppActionSheet } from "@/components/ui/AppActionSheet";
import { DialogHost } from "@/components/ui/DialogHost";
import { ToastHost } from "@/components/ui/ToastHost";
import { findLanguage } from "@/l10n/languages";
import { restoreQueryCache, startQueryCachePersist } from "@/data/query/persistCache";
import { rememberPath, useOAuthStore } from "@/state/oauthStore";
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

/** Warm start: paints workspace summaries from the last session while they refetch (see persistCache). */
function PersistQueryCache() {
  const userId = useSessionStore((s) => (s.status === "authenticated" ? (s.user?.id ?? null) : null));
  useEffect(() => {
    if (userId == null) return;
    let stop: (() => void) | null = null;
    let cancelled = false;
    void restoreQueryCache(queryClient, userId).finally(() => {
      if (!cancelled) stop = startQueryCachePersist(queryClient, userId);
    });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [userId]);
  return null;
}

function RootNavigator() {
  const { i18n } = useTranslation();
  const isRtl = findLanguage(i18n.language).rtl;
  const scheme = useScheme();
  const themeVars = useThemeVars();
  const colors = useThemeColors();
  const segments = useSegments();
  const pathname = usePathname();
  useEffect(() => rememberPath(pathname), [pathname]);
  // Home has the brand header, so its status bar text stays light; every other screen follows the scheme.
  const onHomeTab = segments.includes("(tabs)" as never) && segments[segments.length - 1] === "home";
  const status = useSessionStore((s) => s.status);
  const user = useSessionStore((s) => s.user);
  const pendingChallenge = useSessionStore((s) => s.pendingChallenge);
  const socialRegistration = useSessionStore((s) => s.socialRegistration);
  const onboardingSeen = useOnboardingStore((s) => s.seen);
  const bootstrap = useSessionStore((s) => s.bootstrap);
  const [minSplashDone, setMinSplashDone] = useState(false);
  // Safety net so a sign-in that never completes cannot keep the cover up forever.
  const oauthPending = useOAuthStore((s) => s.pending);
  const oauthReturning = useOAuthStore((s) => s.returning);
  const [oauthHoldExpired, setOauthHoldExpired] = useState(false);
  useEffect(() => {
    setOauthHoldExpired(false);
    if (!oauthPending) return;
    const timer = setTimeout(() => setOauthHoldExpired(true), 20000);
    return () => clearTimeout(timer);
  }, [oauthPending]);
  // Navigation's own background shows during transitions; keep it on the page colour so dark mode never flashes white.
  const navTheme = useMemo(() => {
    const base = scheme === "dark" ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.brand,
        background: colors.page,
        card: colors.page,
        text: colors.ink,
        border: colors.border,
      },
    };
  }, [colors.border, colors.brand, colors.ink, colors.page, scheme]);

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
    void bootstrap();
    registerWidget();
    void useOnboardingStore.getState().hydrate();
    void hydrateAppearance();
    const timer = setTimeout(() => setMinSplashDone(true), 700);
    return () => clearTimeout(timer);
  }, [bootstrap]);

  // Hide the native splash once fonts are in, so the in-app splash text never flashes a fallback font.
  useEffect(() => {
    if (fontsLoaded) void SplashScreen.hideAsync();
  }, [fontsLoaded]);

  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.documentElement.dir = isRtl ? "rtl" : "ltr";
    }
  }, [isRtl]);

  // Light/dark switch: cover the instant repaint with the old page color and fade it out.
  const lastPage = useRef(colors.page);
  const veilColor = lastPage.current;
  const veil = useSharedValue(0);
  useEffect(() => {
    if (lastPage.current === colors.page) return;
    lastPage.current = colors.page;
    veil.value = 1;
    veil.value = withTiming(0, { duration: 180 });
  }, [colors.page, veil]);
  const veilStyle = useAnimatedStyle(() => ({ opacity: veil.value }));

  const ready =
    fontsLoaded && status !== "booting" && minSplashDone && onboardingSeen !== null;
  // On iOS the browser is a sheet over the app: once it hands control back, cover the screen that started the
  // sign-in until the app has navigated on. Android needs no cover: the return link is answered with the current
  // screen (see +native-intent), so login or register simply stays put with its button busy.
  const holdForOAuth = oauthPending && !oauthHoldExpired && Platform.OS === "ios" && oauthReturning;

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.page);
  }, [colors.page]);

  useEffect(() => {
    if (!ready) return;

    const segmentList = segments as string[];
    const firstSegment = segmentList[0];
    const secondSegment = segmentList[1];
    const inAuthGroup = firstSegment === "(auth)";
    const inAppGroup = firstSegment === "(app)";
    const inOnboarding = firstSegment === "onboarding";

    // While signed out, the OAuth return route manages itself (it shows a plain page, then steps back); redirecting
    // here would replace the screen that started sign-in and drop its pending result. Once signed in, fall through.
    if (firstSegment === "oauth" && status === "unauthenticated") return;

    if (status === "unauthenticated") {
      if (pendingChallenge) {
        if (!inAuthGroup || secondSegment !== "two-factor") {
          router.replace("/(auth)/two-factor");
        }
        return;
      }
      if (!onboardingSeen) {
        if (!inOnboarding) router.replace("/onboarding");
        return;
      }
      if (shouldRedirectToLogin(inAuthGroup, secondSegment, socialRegistration !== null)) {
        router.replace("/(auth)/login");
      }
      return;
    }

    if (status === "authenticated" && user) {
      if (!onboardingSeen) useOnboardingStore.getState().complete();
      if (!user.email_verified) {
        if (!inAuthGroup || secondSegment !== "verify-email") {
          router.replace("/(auth)/verify-email");
        } else {
          useOAuthStore.getState().setPending(false);
        }
        return;
      }
      if (user.workspace_setup_required || user.workspace_id == null) {
        if (!inAuthGroup || secondSegment !== "setup-workspace") {
          router.replace("/(auth)/setup-workspace");
        } else {
          useOAuthStore.getState().setPending(false);
        }
        return;
      }
      if (!inAppGroup) {
        router.replace("/(app)/(tabs)/home");
        return;
      }
      useOAuthStore.getState().setPending(false);
    }
  }, [onboardingSeen, pendingChallenge, ready, segments, socialRegistration, status, user]);

  if (!ready) {
    return <SplashView />;
  }

  return (
    <VariableContextProvider value={themeVars}>
      <ThemeProvider value={navTheme}>
        <View style={{ flex: 1, direction: isRtl ? "rtl" : "ltr", backgroundColor: colors.page }}>
          <StatusBar style={onHomeTab || scheme === "dark" ? "light" : "dark"} animated />
          <Slot />
          {holdForOAuth ? (
            <View style={[StyleSheet.absoluteFill, { zIndex: 200, backgroundColor: "#0D0A1A" }]}>
              <SplashView />
            </View>
          ) : null}
          <AppActionSheet />
          <ToastHost />
          <DialogHost />
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: veilColor, zIndex: 100 }, veilStyle]} />
        </View>
      </ThemeProvider>
    </VariableContextProvider>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <PersistQueryCache />
          <RootNavigator />
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
