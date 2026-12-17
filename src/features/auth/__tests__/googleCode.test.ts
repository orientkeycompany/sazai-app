import { googleCodeFrom } from "@/features/auth/SocialButtons";

jest.mock("expo-apple-authentication", () => ({}));
jest.mock("expo-web-browser", () => ({}));
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("react-native-svg", () => ({ __esModule: true, default: () => null, Path: () => null }));
jest.mock("@/data/api/authApi", () => ({ authApi: {} }));
jest.mock("@/features/auth/useAuthMutations", () => ({ useSocialLoginMutation: () => ({}) }));
jest.mock("@/features/settings/theme", () => ({ useThemeColors: () => ({}) }));
jest.mock("@/components/ui/AnimatedPressable", () => ({ AnimatedPressable: () => null }));

const CODE = "a".repeat(64);

describe("googleCodeFrom", () => {
  it("returns the one-time code from the redirect", () => {
    expect(googleCodeFrom(`sazai://oauth/callback?code=${CODE}`)).toBe(CODE);
  });

  it("returns null on cancel, failure or a malformed code", () => {
    expect(googleCodeFrom("sazai://oauth/callback?error=cancelled")).toBeNull();
    expect(googleCodeFrom("sazai://oauth/callback?error=failed")).toBeNull();
    expect(googleCodeFrom("sazai://oauth/callback?code=short")).toBeNull();
    expect(googleCodeFrom("sazai://oauth/callback")).toBeNull();
  });
});
