import { useNavigation } from "expo-router";
import { useEffect } from "react";
import { BackHandler, Platform } from "react-native";

/**
 * Prevents iOS edge swipe-back (`gestureEnabled: false`) and Android hardware back
 * on sensitive flows (e.g. password reset step 3, 2FA, email verification, workspace setup).
 * When `onBlockedBack` is provided, Android hardware back invokes it instead of exiting.
 */
export function useBlockBackNavigation(
  blocked: boolean,
  onBlockedBack?: () => void,
): void {
  const navigation = useNavigation();

  useEffect(() => {
    navigation.setOptions({ gestureEnabled: !blocked });
  }, [blocked, navigation]);

  useEffect(() => {
    if (!blocked || Platform.OS === "web") return;

    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      onBlockedBack?.();
      return true;
    });

    return () => {
      subscription.remove();
    };
  }, [blocked, onBlockedBack]);
}
