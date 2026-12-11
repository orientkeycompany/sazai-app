import { router, type Href } from "expo-router";
import { useEffect } from "react";

/** Store and channel OAuth return to sazai://oauth/callback; the auth session reads it, so the router only needs to step back. */
export default function OAuthCallbackRoute() {
  useEffect(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/(app)/(tabs)/home" as Href);
  }, []);
  return null;
}
