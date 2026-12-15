import { mobileEnvelope } from "@/data/api/httpClient";

jest.mock(
  "@react-native-async-storage/async-storage",
  () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

jest.mock("expo-constants", () => ({
  __esModule: true,
  default: {
    expoConfig: { hostUri: "192.168.0.101:8081" },
    linkingUri: "exp://192.168.0.101:8081",
  },
}));

jest.mock("expo-secure-store", () => ({
  getItemAsync: async () => "token",
  setItemAsync: async () => undefined,
  deleteItemAsync: async () => undefined,
}));

const sentHeaders = (fn: jest.Mock, call: number) =>
  (fn.mock.calls[call][1] as RequestInit).headers as Record<string, string>;

describe("ETag revalidation", () => {
  it("sends If-None-Match and reuses the cached body on 304", async () => {
    const fn = jest
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: { a: 1 } }), { status: 200, headers: { ETag: '"v1"' } }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 304 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: { a: 2 } }), { status: 200, headers: { ETag: '"v2"' } }),
      );
    global.fetch = fn as unknown as typeof fetch;
    const req = { method: "GET", path: "profile/options", authenticated: true } as const;

    expect(await mobileEnvelope(req)).toEqual({ data: { a: 1 } });
    expect(sentHeaders(fn, 0)["If-None-Match"]).toBeUndefined();

    expect(await mobileEnvelope(req)).toEqual({ data: { a: 1 } });
    expect(sentHeaders(fn, 1)["If-None-Match"]).toBe('"v1"');

    expect(await mobileEnvelope(req)).toEqual({ data: { a: 2 } });
    expect(sentHeaders(fn, 2)["If-None-Match"]).toBe('"v1"');
  });

  it("never sends If-None-Match for other endpoints", async () => {
    const fn = jest.fn(async () =>
      new Response(JSON.stringify({ data: {} }), { status: 200, headers: { ETag: '"x"' } }),
    );
    global.fetch = fn as unknown as typeof fetch;
    const req = { method: "GET", path: "dashboard", authenticated: true } as const;

    await mobileEnvelope(req);
    await mobileEnvelope(req);
    expect(sentHeaders(fn as unknown as jest.Mock, 1)["If-None-Match"]).toBeUndefined();
  });
});
