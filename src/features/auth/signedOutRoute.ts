/** Auth screens that only make sense for a signed-in user (or a pending social sign-up). */
const NEEDS_SESSION = new Set(["verify-email", "setup-workspace"]);

/**
 * True when a signed-out user is looking at the wrong screen and must go to login.
 * verify-email sits inside the (auth) group, so being in the group alone is not enough.
 */
export function shouldRedirectToLogin(
  inAuthGroup: boolean,
  screen: string | undefined,
  hasSocialRegistration: boolean,
): boolean {
  if (!inAuthGroup) return true;
  if (screen && NEEDS_SESSION.has(screen)) return true;
  return screen === "social-onboarding" && !hasSocialRegistration;
}
