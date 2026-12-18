import { create } from "zustand";

import { unregisterPush } from "@/core/push/push";
import { authApi, registerUnauthorizedHandler } from "@/data/api/authApi";
import { clearPersistedQueryCache } from "@/data/query/persistCache";
import type {
  AuthUser,
  MobileChallenge,
  SocialRegistration,
} from "@/data/models/auth";
import i18n, { hydrateLocale } from "@/l10n/i18n";
import { showToast } from "@/state/toastStore";

export type SessionStatus = "booting" | "unauthenticated" | "authenticated";

interface SessionState {
  status: SessionStatus;
  user: AuthUser | null;
  pendingChallenge: MobileChallenge | null;
  socialRegistration: SocialRegistration | null;
  restoreError: unknown;
  bootstrap: () => Promise<void>;
  setAuthenticated: (user: AuthUser) => void;
  setPendingChallenge: (challenge: MobileChallenge | null) => void;
  setSocialRegistration: (registration: SocialRegistration | null) => void;
  refreshUser: () => Promise<AuthUser>;
  signOut: () => Promise<void>;
  clearOnUnauthorized: () => void;
}

export const useSessionStore = create<SessionState>((set) => ({
  status: "booting",
  user: null,
  pendingChallenge: null,
  socialRegistration: null,
  restoreError: null,

  bootstrap: async () => {
    set({ status: "booting", restoreError: null });
    await hydrateLocale();
    try {
      const [user, challenge] = await Promise.all([
        authApi.restoreSession(),
        authApi.pendingChallenge(),
      ]);
      if (user) {
        set({
          status: "authenticated",
          user,
          pendingChallenge: null,
          restoreError: null,
        });
      } else {
        set({
          status: "unauthenticated",
          user: null,
          pendingChallenge: challenge,
          restoreError: null,
        });
      }
    } catch (error) {
      const challenge = await authApi.pendingChallenge().catch(() => null);
      set({
        status: "unauthenticated",
        user: null,
        pendingChallenge: challenge,
        restoreError: error,
      });
    }
  },

  setAuthenticated: (user) => {
    set({
      status: "authenticated",
      user,
      pendingChallenge: null,
      socialRegistration: null,
      restoreError: null,
    });
  },

  setPendingChallenge: (pendingChallenge) => {
    set({ pendingChallenge });
  },

  setSocialRegistration: (socialRegistration) => {
    set({ socialRegistration });
  },

  refreshUser: async () => {
    const user = await authApi.refreshUser();
    set({ status: "authenticated", user });
    return user;
  },

  signOut: async () => {
    await unregisterPush();
    await authApi.logout();
    await clearPersistedQueryCache();
    set({
      status: "unauthenticated",
      user: null,
      pendingChallenge: null,
      socialRegistration: null,
      restoreError: null,
    });
  },

  clearOnUnauthorized: () => {
    void clearPersistedQueryCache();
    // Say why the user landed back on login instead of failing silently.
    if (useSessionStore.getState().status === "authenticated") {
      showToast(i18n.t("errSessionExpired"), { tone: "error" });
    }
    set({
      status: "unauthenticated",
      user: null,
      pendingChallenge: null,
      socialRegistration: null,
    });
  },
}));

registerUnauthorizedHandler(() => {
  useSessionStore.getState().clearOnUnauthorized();
});
