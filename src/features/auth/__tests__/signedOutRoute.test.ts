import { shouldRedirectToLogin } from "@/features/auth/signedOutRoute";

describe("shouldRedirectToLogin", () => {
  it("leaves signed-out users on the public auth screens", () => {
    for (const screen of ["login", "register", "forgot-password", "two-factor"]) {
      expect(shouldRedirectToLogin(true, screen, false)).toBe(false);
    }
  });

  it("sends users out of verify-email and setup-workspace after sign-out", () => {
    expect(shouldRedirectToLogin(true, "verify-email", false)).toBe(true);
    expect(shouldRedirectToLogin(true, "setup-workspace", false)).toBe(true);
  });

  it("keeps social onboarding only while a registration is pending", () => {
    expect(shouldRedirectToLogin(true, "social-onboarding", true)).toBe(false);
    expect(shouldRedirectToLogin(true, "social-onboarding", false)).toBe(true);
  });

  it("redirects anything outside the auth group", () => {
    expect(shouldRedirectToLogin(false, undefined, false)).toBe(true);
  });
});
