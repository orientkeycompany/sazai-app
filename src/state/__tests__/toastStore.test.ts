jest.mock("expo-haptics", () => ({
  notificationAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: {
    Success: "success",
    Warning: "warning",
    Error: "error",
  },
}));

import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

import { hideToast, showToast, useToastStore } from "../toastStore";

describe("toastStore", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    hideToast();
  });

  afterEach(() => {
    hideToast();
    jest.useRealTimers();
  });

  it("supports warning tone and triggers warning haptics on native", () => {
    const originalOs = Platform.OS;
    Platform.OS = "ios";
    try {
      showToast("Watch out", { tone: "warning" });
      expect(useToastStore.getState().current?.tone).toBe("warning");
      expect(useToastStore.getState().current?.message).toBe("Watch out");
      expect(Haptics.notificationAsync).toHaveBeenCalledWith(
        Haptics.NotificationFeedbackType.Warning,
      );
    } finally {
      Platform.OS = originalOs;
    }
  });
});
