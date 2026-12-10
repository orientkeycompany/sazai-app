import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const memoryFallback = new Map<string, string>();

/**
 * expo-secure-store on iOS/Android only allows [a-zA-Z0-9._-].
 */
function sanitizeKey(key: string): string {
  return key.replace(/[^a-zA-Z0-9._-]/g, "_");
}

/**
 * Stores sensitive auth tokens in Keychain / Keystore on iOS/Android
 * and falls back to localStorage on web for browser testing.
 */
export const secureStorage = {
  async getItem(key: string): Promise<string | null> {
    const safeKey = sanitizeKey(key);
    if (Platform.OS === "web") {
      try {
        return typeof window !== "undefined" && window.localStorage
          ? window.localStorage.getItem(safeKey)
          : (memoryFallback.get(safeKey) ?? null);
      } catch {
        return memoryFallback.get(safeKey) ?? null;
      }
    }
    return SecureStore.getItemAsync(safeKey);
  },

  async setItem(key: string, value: string): Promise<void> {
    const safeKey = sanitizeKey(key);
    if (Platform.OS === "web") {
      try {
        if (typeof window !== "undefined" && window.localStorage) {
          window.localStorage.setItem(safeKey, value);
          return;
        }
      } catch {
        // Fallback to in-memory map if storage is restricted.
      }
      memoryFallback.set(safeKey, value);
      return;
    }
    await SecureStore.setItemAsync(safeKey, value);
  },

  async deleteItem(key: string): Promise<void> {
    const safeKey = sanitizeKey(key);
    if (Platform.OS === "web") {
      try {
        if (typeof window !== "undefined" && window.localStorage) {
          window.localStorage.removeItem(safeKey);
          return;
        }
      } catch {
        // Ignore restricted storage errors.
      }
      memoryFallback.delete(safeKey);
      return;
    }
    await SecureStore.deleteItemAsync(safeKey);
  },
};
