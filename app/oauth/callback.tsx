import { router, useFocusEffect, type Href } from "expo-router";
import { useCallback } from "react";

import { SplashView } from "@/components/ui/SplashView";
import { useOAuthStore } from "@/state/oauthStore";
import { useSessionStore } from "@/state/sessionStore";

/**
 * Fallback for the OAuth return link (sazai://oauth/callback). While the app is running the link is answered with
 * the current screen (see +native-intent), so this route is only reached when the app was started by the link
 * itself. It shows the splash while sign-in finishes, then leaves once sign-in has settled. Signed-in users are
 * sent on by the root guard.
 */
export default function OAuthCallbackRoute() {
  const pending = useOAuthStore((s) => s.pending);
  const status = useSessionStore((s) => s.status);

  // Only while on screen: a screen pushed on top (two-factor, social sign-up) must not be popped by this route.
  useFocusEffect(
    useCallback(() => {
      if (pending || useSessionStore.getState().status !== "unauthenticated") return;
      if (router.canGoBack()) router.back();
      else router.replace("/(auth)/login" as Href);
    }, [pending, status]),
  );

  return <SplashView />;
}
