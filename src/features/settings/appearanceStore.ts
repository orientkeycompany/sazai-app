import AsyncStorage from "@react-native-async-storage/async-storage";
import { Appearance } from "react-native";
import { create } from "zustand";

export type ThemeMode = "light" | "dark" | "system";

export const ACCENTS = ["violet", "emerald", "navy", "rose", "amber", "cyan"] as const;
export type Accent = (typeof ACCENTS)[number];

export const ACCENT_COLORS: Record<Accent, string> = {
  violet: "#6A54D8",
  emerald: "#059669",
  navy: "#1E40AF",
  rose: "#BE123C",
  amber: "#B45309",
  cyan: "#0E7490",
};

const STORAGE_KEY = "saz.mobile.appearance";

interface AppearanceState {
  mode: ThemeMode;
  accent: Accent;
  setMode: (mode: ThemeMode) => void;
  setAccent: (accent: Accent) => void;
}

/** Syncs native views (keyboards, alerts) with the choice; web has no setColorScheme and reads the store. */
function applyScheme(mode: ThemeMode): void {
  if (typeof Appearance.setColorScheme === "function") Appearance.setColorScheme(mode === "system" ? "unspecified" : mode);
}

function persist(state: Pick<AppearanceState, "mode" | "accent">): void {
  void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export const useAppearanceStore = create<AppearanceState>((set, get) => ({
  mode: "system",
  accent: "violet",
  setMode: (mode) => {
    applyScheme(mode);
    set({ mode });
    persist({ mode, accent: get().accent });
  },
  setAccent: (accent) => {
    set({ accent });
    persist({ mode: get().mode, accent });
  },
}));

/** Restores the saved theme choice once at app start. */
export async function hydrateAppearance(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw) as Partial<{ mode: ThemeMode; accent: Accent }>;
    const mode = saved.mode === "light" || saved.mode === "dark" ? saved.mode : "system";
    const accent = ACCENTS.find((a) => a === saved.accent) ?? "violet";
    applyScheme(mode);
    useAppearanceStore.setState({ mode, accent });
  } catch {
    // Unreadable preference: keep defaults.
  }
}
