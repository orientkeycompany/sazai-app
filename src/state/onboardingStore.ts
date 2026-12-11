import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";

const STORAGE_KEY = "saz.mobile.onboarded";

interface OnboardingState {
  /** `null` until the stored flag has been read. */
  seen: boolean | null;
  hydrate: () => Promise<void>;
  complete: () => void;
}

export const useOnboardingStore = create<OnboardingState>((set) => ({
  seen: null,
  hydrate: async () => {
    try {
      set({ seen: (await AsyncStorage.getItem(STORAGE_KEY)) === "1" });
    } catch {
      set({ seen: true });
    }
  },
  complete: () => {
    set({ seen: true });
    void AsyncStorage.setItem(STORAGE_KEY, "1");
  },
}));
