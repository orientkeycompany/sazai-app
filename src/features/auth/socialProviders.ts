export type SocialProvider = "google" | "apple";

/**
 * Sign-in providers this device may offer, in display order.
 * iPhone and iPad: Apple and Google (App Store guideline 4.8 wants Apple beside any third-party login).
 * Android and web: Google only; Sign in with Apple has no native sheet there.
 */
export function socialProviders(
  platform: string,
  flags: { google: boolean; apple: boolean },
  appleAvailable: boolean,
): SocialProvider[] {
  const providers: SocialProvider[] = [];
  if (platform === "ios" && flags.apple && appleAvailable) providers.push("apple");
  if (flags.google) providers.push("google");
  return providers;
}
