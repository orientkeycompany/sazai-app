import * as Haptics from "expo-haptics";
import { Platform } from "react-native";
import { create } from "zustand";

export type ToastTone = "success" | "error" | "warning" | "info";

export interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastState {
  current: ToastItem | null;
  show: (
    message: string,
    options?: { tone?: ToastTone; durationMs?: number },
  ) => void;
  hide: () => void;
}

let nextToastId = 1;
let dismissTimer: ReturnType<typeof setTimeout> | null = null;

function clearDismissTimer(): void {
  if (dismissTimer) {
    clearTimeout(dismissTimer);
    dismissTimer = null;
  }
}

export const useToastStore = create<ToastState>((set) => ({
  current: null,
  show: (message, options) => {
    const trimmed = message.trim();
    if (!trimmed) return;
    const tone: ToastTone = options?.tone ?? "info";
    const durationMs = options?.durationMs ?? 3200;
    const id = nextToastId++;

    clearDismissTimer();

    if (Platform.OS !== "web") {
      if (tone === "success") {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else if (tone === "warning") {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      } else if (tone === "error") {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
    }

    set({ current: { id, message: trimmed, tone } });

    dismissTimer = setTimeout(() => {
      set((state) => (state.current?.id === id ? { current: null } : state));
      dismissTimer = null;
    }, durationMs);
  },
  hide: () => {
    clearDismissTimer();
    set({ current: null });
  },
}));

export function showToast(
  message: string,
  options?: { tone?: ToastTone; durationMs?: number },
): void {
  useToastStore.getState().show(message, options);
}

export function hideToast(): void {
  useToastStore.getState().hide();
}
