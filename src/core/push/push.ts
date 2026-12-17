import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { realtimeApi } from "@/data/api/realtimeApi";

let registeredToken: string | null = null;

let handlerInstalled = false;

// Without a handler, pushes that arrive while the app is open are dropped silently.
function installForegroundHandler(): void {
  if (handlerInstalled) return;
  handlerInstalled = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync("saz_push_alerts", {
    name: "Saz AI",
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
  });
}

/**
 * Asks for permission once, then registers this device's native push token.
 * shortcut: iOS returns an APNs token while the backend sends through FCM; add
 * Firebase (google-services / GoogleService-Info) before shipping iOS push.
 */
export async function registerPush(): Promise<void> {
  if (Platform.OS !== "ios" && Platform.OS !== "android") return;
  try {
    installForegroundHandler();
    await ensureAndroidChannel();
    let { status } = await Notifications.getPermissionsAsync();
    if (status === "undetermined") ({ status } = await Notifications.requestPermissionsAsync());
    if (status !== "granted") return;
    const { data } = await Notifications.getDevicePushTokenAsync();
    if (typeof data !== "string" || data.length < 32 || data === registeredToken) return;
    await realtimeApi.registerPushToken(data, Platform.OS);
    registeredToken = data;
  } catch {
    // No push config (Expo Go, simulator, missing Firebase): the app works without it.
  }
}

/** Best-effort removal before sign-out, so a signed-out device stops getting pushes. */
export async function unregisterPush(): Promise<void> {
  const token = registeredToken;
  registeredToken = null;
  if (!token) return;
  await realtimeApi.deletePushToken(token).catch(() => undefined);
}
