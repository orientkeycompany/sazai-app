import { create } from "zustand";

interface OAuthState {
  /** True from the moment a browser sign-in starts until the app has navigated on or the sign-in failed. */
  pending: boolean;
  /** True once the browser has handed control back and the app is finishing the sign-in. */
  returning: boolean;
  setPending: (pending: boolean) => void;
  setReturning: () => void;
}

export const useOAuthStore = create<OAuthState>((set) => ({
  pending: false,
  returning: false,
  setPending: (pending) => set(pending ? { pending } : { pending: false, returning: false }),
  setReturning: () => set({ returning: true }),
}));

let currentPath = "/";

/** Remembers the screen the user is on, so the OAuth return link can be answered with "stay here". */
export function rememberPath(path: string): void {
  currentPath = path;
}

export function getRememberedPath(): string {
  return currentPath;
}
