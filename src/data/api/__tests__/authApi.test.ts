import * as SecureStore from "expo-secure-store";

import { isProductionEnv, resolveApiBaseUrl, resolveReverbHost } from "@/core/config/env";
import { authApi, registerUnauthorizedHandler } from "@/data/api/authApi";
import { formatApiError } from "@/data/api/httpClient";
import { workspaceApi } from "@/data/api/workspaceApi";
import {
  AuthError,
  ServerError,
  TwoFactorRequiredError,
} from "@/data/models/auth";
import { setAppLocale } from "@/l10n/i18n";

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

jest.mock("expo-secure-store", () => {
  const store = new Map<string, string>();
  const assertValidKey = (k: string) => {
    if (!/^[a-zA-Z0-9._-]+$/.test(k)) {
      throw new Error(`Invalid SecureStore key: ${k}`);
    }
  };
  return {
    getItemAsync: jest.fn(async (k: string) => {
      assertValidKey(k);
      return store.get(k) ?? null;
    }),
    setItemAsync: jest.fn(async (k: string, v: string) => {
      assertValidKey(k);
      store.set(k, v);
    }),
    deleteItemAsync: jest.fn(async (k: string) => {
      assertValidKey(k);
      store.delete(k);
    }),
  };
});

describe("isProductionEnv", () => {
  it("treats a mistyped env in a release build as production", () => {
    expect(isProductionEnv("pro", false)).toBe(true);
    expect(isProductionEnv("prod", true)).toBe(true);
    expect(isProductionEnv("dev", false)).toBe(false);
    expect(isProductionEnv("dev", true)).toBe(false);
    expect(isProductionEnv("pro", true)).toBe(false);
  });

  it("forces https for a release build whose env name is mistyped", () => {
    const url = resolveApiBaseUrl({ isDev: false, appEnv: "pro", configuredUrl: "http://10.0.0.5:8000", prodUrl: "https://sazai.net" });
    expect(url).toBe("https://sazai.net");
  });
});

describe("resolveApiBaseUrl", () => {
  it("resolves LAN IP from Metro hostUri when set to auto in dev", () => {
    const url = resolveApiBaseUrl({
      isDev: true,
      appEnv: "dev",
      configuredUrl: "auto",
      apiPort: "8000",
      hostUri: "192.168.1.50:8081",
    });
    expect(url).toBe("http://192.168.1.50:8000");
  });

  it("uses explicit URL when configured", () => {
    const url = resolveApiBaseUrl({
      isDev: true,
      appEnv: "dev",
      configuredUrl: "http://10.0.2.2:8000/",
    });
    expect(url).toBe("http://10.0.2.2:8000");
  });

  it("enforces HTTPS in prod", () => {
    const url = resolveApiBaseUrl({
      isDev: false,
      appEnv: "prod",
      configuredUrl: "http://insecure.example.com",
      prodUrl: "https://sazai.net",
    });
    expect(url).toBe("https://sazai.net");
  });
});

describe("resolveReverbHost", () => {
  it("resolves LAN IP from Metro hostUri when set to auto in dev", () => {
    expect(
      resolveReverbHost({
        isDev: true,
        appEnv: "dev",
        configuredHost: "auto",
        hostUri: "192.168.0.101:8081",
      }),
    ).toBe("192.168.0.101");
  });

  it("uses explicit host when configured", () => {
    expect(
      resolveReverbHost({
        isDev: true,
        appEnv: "dev",
        configuredHost: "saz-ai.test",
      }),
    ).toBe("saz-ai.test");
  });

  it("defaults to sazai.net in prod", () => {
    expect(
      resolveReverbHost({
        isDev: false,
        appEnv: "prod",
        configuredHost: "auto",
      }),
    ).toBe("sazai.net");
  });
});

describe("authApi", () => {
  const originalFetch = global.fetch;

  beforeEach(async () => {
    await authApi.logout();
    jest.restoreAllMocks();
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  it("persists token and returns user on login", async () => {
    global.fetch = jest.fn(async () =>
      new Response(
        JSON.stringify({
          data: {
            token: "tok_123",
            user: {
              id: 1,
              name: "Zana",
              email: "zana@sazai.net",
              email_verified: true,
              two_factor: null,
            },
          },
        }),
        { status: 200 },
      ),
    ) as unknown as typeof fetch;

    const user = await authApi.login("zana@sazai.net", "secret123");
    expect(user.email).toBe("zana@sazai.net");
    expect(SecureStore.setItemAsync).toHaveBeenCalled();
  });

  it("throws TwoFactorRequiredError and persists challenge when 2FA is returned", async () => {
    global.fetch = jest.fn(async () =>
      new Response(
        JSON.stringify({
          data: {
            challenge: "chg_abc",
            factor: "authenticator",
            channels: [],
            expires_at: new Date(Date.now() + 60_000).toISOString(),
          },
        }),
        { status: 200 },
      ),
    ) as unknown as typeof fetch;

    await expect(
      authApi.login("zana@sazai.net", "secret123"),
    ).rejects.toThrow(TwoFactorRequiredError);

    const pending = await authApi.pendingChallenge();
    expect(pending?.challenge).toBe("chg_abc");
  });

  it("maps INVALID_CREDENTIALS to AuthError", async () => {
    global.fetch = jest.fn(async () =>
      new Response(
        JSON.stringify({
          error: { code: "INVALID_CREDENTIALS" },
        }),
        { status: 422 },
      ),
    ) as unknown as typeof fetch;

    await expect(
      authApi.login("zana@sazai.net", "wrong"),
    ).rejects.toMatchObject({ code: "invalidCredentials" });
  });

  it("maps 429 to rateLimited AuthError", async () => {
    global.fetch = jest.fn(async () =>
      new Response(JSON.stringify({}), { status: 429 }),
    ) as unknown as typeof fetch;

    await expect(
      authApi.login("zana@sazai.net", "secret123"),
    ).rejects.toMatchObject({ code: "rateLimited" });
  });

  it("triggers single-flight unauthorized handler on 401", async () => {
    const onUnauthorized = jest.fn();
    registerUnauthorizedHandler(onUnauthorized);

    // Seed token via login
    global.fetch = jest.fn(async () =>
      new Response(
        JSON.stringify({
          data: {
            token: "tok_abc",
            user: {
              id: 1,
              name: "Zana",
              email: "zana@sazai.net",
              email_verified: true,
            },
          },
        }),
        { status: 200 },
      ),
    ) as unknown as typeof fetch;
    await authApi.login("zana@sazai.net", "secret123");

    global.fetch = jest.fn(async () =>
      new Response(JSON.stringify({}), { status: 401 }),
    ) as unknown as typeof fetch;

    await expect(authApi.refreshUser()).rejects.toBeInstanceOf(AuthError);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it("keeps the provider message on a 5xx response", async () => {
    global.fetch = jest.fn(async () =>
      new Response(JSON.stringify({ error: { message: "OpenAI quota exceeded" } }), { status: 502 }),
    ) as unknown as typeof fetch;

    const error = await authApi.verifyPasswordResetCode("zana@sazai.net", "12345678").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ServerError);
    expect(formatApiError(error, (k) => k)).toBe("OpenAI quota exceeded");
  });

  it("validates 64-character reset_token on verifyPasswordResetCode", async () => {
    global.fetch = jest.fn(async () =>
      new Response(
        JSON.stringify({ data: { reset_token: "short" } }),
        { status: 200 },
      ),
    ) as unknown as typeof fetch;

    await expect(
      authApi.verifyPasswordResetCode("zana@sazai.net", "12345678"),
    ).rejects.toBeInstanceOf(ServerError);
  });

  it("returns user when socialLogin signs into existing account", async () => {
    global.fetch = jest.fn(async () =>
      new Response(
        JSON.stringify({
          data: {
            token: "tok_social",
            user: {
              id: 2,
              name: "Zana",
              email: "zana@sazai.net",
              email_verified: true,
            },
          },
        }),
        { status: 200 },
      ),
    ) as unknown as typeof fetch;

    const user = await authApi.socialLogin("google", "id_token_xyz");
    expect(user.id).toBe(2);
  });

  it("googleExchange posts the one-time code and returns the user", async () => {
    const fetchMock = jest.fn(async () =>
      new Response(
        JSON.stringify({
          data: {
            token: "tok_exchange",
            user: { id: 3, name: "Zana", email: "zana@sazai.net", email_verified: true },
          },
        }),
        { status: 200 },
      ),
    );
    global.fetch = fetchMock as unknown as typeof fetch;

    const user = await authApi.googleExchange("c".repeat(64));
    expect(user.id).toBe(3);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain("auth/social/google/exchange");
    expect(JSON.parse(String(init.body))).toEqual({ code: "c".repeat(64) });
  });

  it("throws SocialRegistrationRequiredError with appleName override on new social account", async () => {
    global.fetch = jest.fn(async () =>
      new Response(
        JSON.stringify({
          data: {
            registration_ticket: "ticket_123",
            email: "new@sazai.net",
            name: "Fallback",
          },
        }),
        { status: 200 },
      ),
    ) as unknown as typeof fetch;

    await expect(
      authApi.socialLogin("apple", "apple_tok", "nonce_1", "Ava Karim"),
    ).rejects.toMatchObject({
      name: "SocialRegistrationRequiredError",
      registration: {
        registration_ticket: "ticket_123",
        email: "new@sazai.net",
        name: "Ava Karim",
      },
    });
  });

  it("starts authenticator 2FA setup and returns secret + user", async () => {
    global.fetch = jest.fn(async () =>
      new Response(
        JSON.stringify({
          data: {
            token: "tok_2fa",
            user: {
              id: 1,
              name: "Zana",
              email: "zana@sazai.net",
              email_verified: true,
            },
          },
        }),
        { status: 200 },
      ),
    ) as unknown as typeof fetch;
    await authApi.login("zana@sazai.net", "secret123");

    global.fetch = jest.fn(async () =>
      new Response(
        JSON.stringify({
          data: {
            user: {
              id: 1,
              name: "Zana",
              email: "zana@sazai.net",
              email_verified: true,
              two_factor: null,
            },
            secret: "JBSWY3DPEHPK3PXP",
            otpauth_url: "otpauth://totp/SazAI?secret=JBSWY3DPEHPK3PXP",
          },
        }),
        { status: 200 },
      ),
    ) as unknown as typeof fetch;

    const res = await authApi.changeAuthenticator("start", "secret123");
    expect(res.secret).toBe("JBSWY3DPEHPK3PXP");
  });

  it("creates workspace via workspaceApi.saveBusiness", async () => {
    global.fetch = jest.fn(async () =>
      new Response(
        JSON.stringify({
          data: {
            token: "tok_ws",
            user: {
              id: 1,
              name: "Zana",
              email: "zana@sazai.net",
              email_verified: true,
            },
          },
        }),
        { status: 200 },
      ),
    ) as unknown as typeof fetch;
    await authApi.login("zana@sazai.net", "secret123");

    global.fetch = jest.fn(async () =>
      new Response(
        JSON.stringify({
          data: {
            id: 1,
            name: "Zana",
            email: "zana@sazai.net",
            email_verified: true,
            workspace_id: 42,
            workspace_name: "Zana Shop",
            workspace_setup_required: false,
          },
        }),
        { status: 200 },
      ),
    ) as unknown as typeof fetch;

    const updated = await workspaceApi.saveBusiness(
      {
        name: "Zana Shop",
        timezone: "Asia/Baghdad",
        ai_language_preference: "auto",
        currency: "USD",
      },
      true,
    );
    expect(updated.workspace_id).toBe(42);
    expect(updated.workspace_setup_required).toBe(false);
  });

  it("sends mapped Accept-Language header for ckb, pt, and zh", async () => {
    const sentHeaders: string[] = [];
    global.fetch = jest.fn(async (_url, init) => {
      const headers = (init?.headers ?? {}) as Record<string, string>;
      sentHeaders.push(headers["Accept-Language"] ?? "");
      return new Response(JSON.stringify({ data: { nonce: "n1" } }), {
        status: 200,
      });
    }) as unknown as typeof fetch;

    await setAppLocale("ckb");
    await authApi.requestAppleNonce();
    await setAppLocale("pt");
    await authApi.requestAppleNonce();
    await setAppLocale("zh");
    await authApi.requestAppleNonce();
    await setAppLocale("en");

    expect(sentHeaders).toEqual(["ckb", "pt-BR", "zh-CN"]);
  });

  it("preserves localized server error.message for INVALID_CREDENTIALS, 429, and challengeExpired", async () => {
    const ckbInvalid = "ئیمەیڵ یان وشەی نهێنی هەڵەیە.";
    global.fetch = jest.fn(async () =>
      new Response(
        JSON.stringify({
          error: { code: "INVALID_CREDENTIALS", message: ckbInvalid },
        }),
        { status: 422 },
      ),
    ) as unknown as typeof fetch;

    try {
      await authApi.login("zana@sazai.net", "wrong");
      fail("Expected AuthError");
    } catch (err) {
      expect(err).toBeInstanceOf(AuthError);
      expect(formatApiError(err, (k) => k)).toBe(ckbInvalid);
    }

    const ckbRateLimit = "داواکاری زۆرە. دواتر هەوڵ بدەرەوە.";
    global.fetch = jest.fn(async () =>
      new Response(
        JSON.stringify({ error: { message: ckbRateLimit } }),
        { status: 429 },
      ),
    ) as unknown as typeof fetch;

    try {
      await authApi.login("zana@sazai.net", "wrong");
      fail("Expected AuthError");
    } catch (err) {
      expect(err).toBeInstanceOf(AuthError);
      expect(formatApiError(err, (k) => k)).toBe(ckbRateLimit);
    }

    const ckbChallenge = "ماوەی چوونەژوورەوە بەسەر چوو. دووبارە بچۆ ژوورەوە.";
    global.fetch = jest.fn(async () =>
      new Response(
        JSON.stringify({
          error: {
            message: ckbChallenge,
            fields: { challenge: [ckbChallenge] },
          },
        }),
        { status: 422 },
      ),
    ) as unknown as typeof fetch;

    try {
      await authApi.verifyTwoFactor("ch_123", "123456", false);
      fail("Expected AuthError");
    } catch (err) {
      expect(err).toBeInstanceOf(AuthError);
      expect(formatApiError(err, (k) => k)).toBe(ckbChallenge);
    }
  });
});
