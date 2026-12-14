import { authApi } from "@/data/api/authApi";
import { settingsApi } from "@/data/api/settingsApi";
import { ServerError } from "@/data/models/auth";
import { NotificationPrefsSchema, TeamOverviewSchema } from "@/data/models/settings";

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
  return {
    getItemAsync: async (k: string) => store.get(k) ?? null,
    setItemAsync: async (k: string, v: string) => {
      store.set(k, v);
    },
    deleteItemAsync: async (k: string) => {
      store.delete(k);
    },
  };
});

function mockFetch(body: unknown, status = 200) {
  const fn = jest.fn(async () => new Response(JSON.stringify(body), { status }));
  global.fetch = fn as unknown as typeof fetch;
  return fn;
}

function lastRequest(fn: jest.Mock): { url: string; init: RequestInit } {
  const [url, init] = fn.mock.calls[fn.mock.calls.length - 1] as [string, RequestInit];
  return { url, init };
}

describe("settingsApi", () => {
  beforeEach(async () => {
    mockFetch({
      data: {
        token: "tok_settings",
        user: {
          id: 1,
          name: "Zana",
          email: "zana@sazai.net",
          email_verified: true,
          workspace_id: 10,
        },
      },
    });
    await authApi.login("zana@sazai.net", "secret123");
  });

  it("re-keys cursor lists and sends per_page", async () => {
    const fetchMock = mockFetch({
      data: [{ id: 1, shortcut: "hi", title: "Hello", content: "Hi there" }],
      categories: ["General", "Billing"],
      can_manage: true,
      meta: { next_cursor: null },
    });
    const result = await settingsApi.cannedResponses();
    expect(result.responses).toHaveLength(1);
    expect(result.responses[0].category).toBe("General");
    expect(result.categories).toEqual(["General", "Billing"]);
    expect(result.can_manage).toBe(true);
    expect(lastRequest(fetchMock).url).toContain("settings/canned-responses?per_page=50");
  });

  it("creates with POST and updates with PUT", async () => {
    const fetchMock = mockFetch({ data: { id: 3 } });
    await settingsApi.saveCannedResponse(null, { title: "A" });
    expect(lastRequest(fetchMock).init.method).toBe("POST");
    expect(lastRequest(fetchMock).url).toMatch(/settings\/canned-responses$/);

    await settingsApi.saveCannedResponse(3, { title: "B" });
    expect(lastRequest(fetchMock).init.method).toBe("PUT");
    expect(lastRequest(fetchMock).url).toMatch(/settings\/canned-responses\/3$/);
  });

  it("posts App Store transactions to the verify and restore endpoints", async () => {
    const billing = {
      data: {
        billing_provider: "apple",
        subscribed: true,
        plans: [{ key: "growth", name: "Growth", apple_product_ids: { month: "net.sazai.plan.growth.monthly", year: null } }],
        credit_packs: [{ key: "default", name: "500", apple_product_id: "net.sazai.credits.500" }],
      },
    };
    const fetchMock = mockFetch(billing);
    const verified = await settingsApi.appleVerify("jws.signed.token");
    expect(lastRequest(fetchMock).url).toMatch(/settings\/billing\/apple\/verify$/);
    expect(lastRequest(fetchMock).init.method).toBe("POST");
    expect(JSON.parse(String(lastRequest(fetchMock).init.body))).toEqual({ signed_transaction: "jws.signed.token" });
    expect(verified.billing_provider).toBe("apple");
    expect(verified.plans[0].apple_product_ids?.month).toBe("net.sazai.plan.growth.monthly");
    expect(verified.credit_packs[0].apple_product_id).toBe("net.sazai.credits.500");

    await settingsApi.appleRestore(["a", "b"]);
    expect(lastRequest(fetchMock).url).toMatch(/settings\/billing\/apple\/restore$/);
    expect(JSON.parse(String(lastRequest(fetchMock).init.body))).toEqual({ signed_transactions: ["a", "b"] });
  });

  it("keeps the envelope for audit logs and forwards filters", async () => {
    const fetchMock = mockFetch({
      data: [{ id: 9, action: "settings.updated", actor: { name: "Zana" } }],
      actors: [{ id: 1, name: "Zana" }],
      stats: { total_30d: 12, config_changes: 3, access_events: 1, security_alerts: 0 },
      meta: { next_cursor: "abc" },
    });
    const page = await settingsApi.auditLogs(
      { action: "settings", userId: 1, search: " plan " },
      "cur1",
    );
    expect(page.data[0].id).toBe("9");
    expect(page.meta?.next_cursor).toBe("abc");
    expect(page.stats?.total_30d).toBe(12);
    const url = lastRequest(fetchMock).url;
    expect(url).toContain("action=settings");
    expect(url).toContain("user_id=1");
    expect(url).toContain("search=plan");
    expect(url).toContain("cursor=cur1");
  });

  it("merges overview, keys and webhooks for integrations", async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: { channels_count: 2, supported_events: ["order.created"], can_manage: true },
          }),
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [{ id: 1, name: "POS", masked_key: "sk_live_1234", last_four: "1234" }],
          }),
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [
              { id: 2, name: "Sync", url: "https://example.com/hook", events: ["order.created"] },
            ],
          }),
        ),
      );
    global.fetch = fetchMock as unknown as typeof fetch;
    const data = await settingsApi.integrations();
    expect(data.api_keys[0].name).toBe("POS");
    expect(data.webhooks[0].is_active).toBe(true);
    expect(data.channels_count).toBe(2);
  });

  it("rejects payloads that miss required fields", async () => {
    mockFetch({ data: { members: [] } });
    await expect(settingsApi.team()).rejects.toBeInstanceOf(ServerError);
  });

  it("coerces delivery fees and defaults", async () => {
    mockFetch({
      data: {
        currency: "IQD",
        currencies: ["IQD", "USD"],
        zones: [{ id: 1, name: "Erbil", fee: "2500" }],
        can_manage: true,
      },
    });
    const data = await settingsApi.delivery();
    expect(data.zones[0].fee).toBe(2500);
    expect(data.zones[0].is_active).toBe(true);
    expect(data.ai_takes_orders).toBe(true);
  });

  it("returns share-ready JSON for data exports", async () => {
    mockFetch({ data: { filename: "export.json", payload: { user: { id: 1 } } } });
    const file = await settingsApi.exportFile("account");
    expect(file.filename).toBe("export.json");
    expect(JSON.parse(file.json)).toEqual({ user: { id: 1 } });
  });
});

describe("settings schemas", () => {
  it("fills notification defaults and clamps volume", () => {
    const parsed = NotificationPrefsSchema.parse({ sound_volume: 180, push: { messages: true } });
    expect(parsed.sound_volume).toBe(100);
    expect(parsed.sound_tone).toBe("classic");
    expect(parsed.quiet_hours_start).toBe("22:00");
    expect(parsed.push.messages).toBe(true);
  });

  it("requires a team object", () => {
    expect(TeamOverviewSchema.safeParse({}).success).toBe(false);
    expect(TeamOverviewSchema.safeParse({ team: { id: 1 } }).success).toBe(true);
  });
});
