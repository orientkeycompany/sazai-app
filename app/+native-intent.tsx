import { getRememberedPath } from "@/state/oauthStore";

/**
 * The OAuth return link (sazai://oauth/callback) is read by the auth session itself, so it must not navigate.
 * Answering with the screen the user is already on keeps login or register in place (button busy) until sign-in
 * finishes and the guard sends them to the dashboard, with no extra screen in between. A cold start has no such
 * screen, so it goes to the entry route.
 */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string {
  if (!/oauth\/callback/.test(path)) return path;
  return initial ? "/" : getRememberedPath();
}
