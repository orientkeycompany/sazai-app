import { socialProviders } from "@/features/auth/socialProviders";

const both = { google: true, apple: true };

describe("socialProviders", () => {
  it("offers Apple first, then Google, on iOS", () => {
    expect(socialProviders("ios", both, true)).toEqual(["apple", "google"]);
  });

  it("never offers Apple on Android or web, even when its flag is on", () => {
    expect(socialProviders("android", both, true)).toEqual(["google"]);
    expect(socialProviders("web", both, true)).toEqual(["google"]);
  });

  it("hides Apple on an iOS device that cannot use it", () => {
    expect(socialProviders("ios", both, false)).toEqual(["google"]);
  });

  it("respects the build flags", () => {
    expect(socialProviders("ios", { google: false, apple: true }, true)).toEqual(["apple"]);
    expect(socialProviders("android", { google: false, apple: true }, true)).toEqual([]);
  });
});
