import { aiApi, knowledgeApi, knowledgeForm } from "@/data/api/aiApi";
import { analyticsApi } from "@/data/api/analyticsApi";
import { authApi } from "@/data/api/authApi";
import { automationsApi, triggerConfigBody } from "@/data/api/automationsApi";
import { channelsApi, webChatBody } from "@/data/api/channelsApi";
import { AI_LANGUAGE_OPTIONS } from "@/data/models/ai";
import { countSteps } from "@/data/models/automations";

jest.mock(
  "@react-native-async-storage/async-storage",
  () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

jest.mock("expo-constants", () => ({
  __esModule: true,
  default: { expoConfig: { hostUri: "192.168.0.101:8081" }, linkingUri: "exp://192.168.0.101:8081" },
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

jest.mock("expo-file-system/legacy", () => ({
  cacheDirectory: "file:///cache/",
  downloadAsync: jest.fn(async (_url: string, target: string) => ({ uri: target, status: 200 })),
}));

function mockFetch(body: unknown, status = 200) {
  const fn = jest.fn(async () =>
    status === 204 ? new Response(null, { status }) : new Response(JSON.stringify(body), { status }),
  );
  global.fetch = fn as unknown as typeof fetch;
  return fn;
}

function lastRequest(fn: jest.Mock): { url: string; method: string; body: unknown } {
  const [url, init] = fn.mock.calls[fn.mock.calls.length - 1] as [string, RequestInit];
  const raw = init.body;
  return { url, method: String(init.method), body: typeof raw === "string" ? JSON.parse(raw) : raw };
}

const UUID = "9d3c7f2e-1b2a-4c5d-8e9f-0a1b2c3d4e5f";

beforeEach(async () => {
  mockFetch({ data: { token: "tok_c", user: { id: 1, name: "Zana", email: "z@sazai.net", email_verified: true, workspace_id: 10 } } });
  await authApi.login("z@sazai.net", "secret123");
});

describe("aiApi", () => {
  it("parses settings and fills missing days", async () => {
    mockFetch({
      data: {
        system_prompt: null,
        timezone: "Asia/Baghdad",
        ai_tone: "friendly",
        ai_response_length: "nope",
        ai_language_preference: "ckb",
        business_hours: { monday: { closed: true, open: "10:00", close: "18:00" } },
        voice: { enabled: false, voice: "Kore", voices: ["Kore", "Puck"], voice_available: true },
        can_manage: true,
      },
    });
    const s = await aiApi.settings();
    expect(s.ai_response_length).toBe("balanced");
    expect(s.business_hours.monday.closed).toBe(true);
    expect(s.business_hours.sunday).toEqual({ closed: false, open: "09:00", close: "17:00" });
    expect(s.voice.voices).toHaveLength(2);
  });

  it("offers 13 languages without the ckb_sorani alias", () => {
    expect(AI_LANGUAGE_OPTIONS).toHaveLength(13);
    expect(AI_LANGUAGE_OPTIONS).not.toContain("ckb_sorani");
  });

  it("sends blank text fields as null on update", async () => {
    mockFetch({ data: { timezone: "UTC" } });
    const s = await aiApi.settings();
    const fetchMock = mockFetch({ data: { timezone: "UTC" } });
    await aiApi.update({
      system_prompt: "  ",
      faq_context: "Q",
      website_url: "",
      timezone: "UTC",
      ai_tone: "match",
      ai_response_length: "balanced",
      ai_language_preference: "auto",
      business_hours: s.business_hours,
      ai_schedule: [{ day: "monday", start: "16:00", end: "09:00" }],
    });
    const req = lastRequest(fetchMock);
    expect(req.method).toBe("PUT");
    expect(req.url).toMatch(/\/ai\/settings$/);
    expect(req.body).toMatchObject({
      system_prompt: null,
      faq_context: "Q",
      website_url: null,
      timezone: "UTC",
      ai_schedule: [{ day: "monday", start: "16:00", end: "09:00" }],
    });
  });

  it("reads the reply schedule and treats a missing or invalid one as 24/7", async () => {
    mockFetch({ data: { ai_schedule: [{ day: "sunday", start: "23:00", end: "01:00" }] } });
    expect((await aiApi.settings()).ai_schedule).toEqual([{ day: "sunday", start: "23:00", end: "01:00" }]);
    mockFetch({ data: { ai_schedule: null } });
    expect((await aiApi.settings()).ai_schedule).toBeNull();
    mockFetch({ data: {} });
    expect((await aiApi.settings()).ai_schedule).toBeNull();
    mockFetch({ data: { ai_schedule: [{ day: "funday", start: "1", end: "2" }] } });
    expect((await aiApi.settings()).ai_schedule).toBeNull();
  });

  it("runs the playground with capped history and trimmed overrides", async () => {
    const fetchMock = mockFetch({ data: { reply_text: "Hi", retrieved_chunks: [{ content: "x", similarity: 0.8 }], latency: { total_ms: 900 } } });
    const history = Array.from({ length: 45 }, (_, i) => ({ role: "user" as const, content: `m${i}` }));
    const run = await aiApi.run(" hello ", history, { tone: "formal", extra_instructions: "  " });
    const body = lastRequest(fetchMock).body as { message: string; history: unknown[]; overrides: Record<string, unknown> };
    expect(body.message).toBe("hello");
    expect(body.history).toHaveLength(40);
    expect(body.overrides).toEqual({ tone: "formal" });
    expect(run.reply_text).toBe("Hi");
    expect(run.retrieved_chunks[0].source_title).toBeNull();
  });
});

describe("knowledgeApi", () => {
  it("lists with usage extras and uuid ids", async () => {
    mockFetch({
      data: [{ id: UUID, title: "FAQ", source_type: "faq", status: "ready", chunks_count: 3 }],
      meta: { next_cursor: null },
      used: 1,
      limit: 5,
      can_manage: true,
    });
    const page = await knowledgeApi.list();
    expect(page.items[0].id).toBe(UUID);
    expect(page).toMatchObject({ used: 1, limit: 5, canManage: true });
  });

  it("builds JSON for text sources and multipart for files", async () => {
    expect(knowledgeForm({ kind: "url", title: " Site ", url: "https://a.com " })).toEqual({
      title: "Site",
      source_type: "url",
      source_url: "https://a.com",
    });
    const form = knowledgeForm({ kind: "file", title: "Menu", file: { uri: "file:///m.pdf", name: "m.pdf", type: "application/pdf" }, sourceType: "pdf" });
    expect(form).toBeInstanceOf(FormData);

    const fetchMock = mockFetch({}, 204);
    await knowledgeApi.remove(UUID);
    expect(lastRequest(fetchMock).method).toBe("DELETE");
    expect(lastRequest(fetchMock).url).toMatch(new RegExp(`/knowledge/${UUID}$`));
  });
});

describe("channelsApi", () => {
  it("parses the overview with defaults", async () => {
    mockFetch({
      data: {
        channels: [{ id: UUID, channel_type: "web_chat", name: "Widget", status: "active", persistent_menu: null }],
        channel_limit: null,
        channels_used: 1,
        email: { configured: false },
        oauth: { whatsapp: true },
        can_manage: true,
      },
    });
    const o = await channelsApi.overview();
    expect(o.channels[0].persistent_menu).toEqual([]);
    expect(o.oauth).toMatchObject({ whatsapp: true, instagram: false });
    expect(o.metrics.ai_share).toBe(0);
  });

  it("reads the WhatsApp warning beside data and drops blank secrets", async () => {
    const fetchMock = mockFetch({ data: { id: UUID, channel_type: "whatsapp" }, warning: "Meta unreachable" }, 201);
    const res = await channelsApi.connectWhatsApp({ name: "", phone_number_id: " 123 ", waba_id: "", access_token: "tok", app_secret: "", verify_token: "" });
    expect(res.warning).toBe("Meta unreachable");
    expect(lastRequest(fetchMock).body).toEqual({ phone_number_id: "123", access_token: "tok" });
  });

  it("maps web_chat to the webchat segment on disconnect", async () => {
    const fetchMock = mockFetch({}, 204);
    await channelsApi.disconnect("web_chat", UUID);
    expect(lastRequest(fetchMock).url).toMatch(new RegExp(`/channels/webchat/${UUID}$`));
  });

  it("uses multipart only when a logo is attached", () => {
    const base = {
      display_name: "",
      primary_color: "#006BFF",
      sender_name: "Agent",
      welcome_message: "Hi",
      widget_mode: "support",
      widget_theme: "light",
      popup_message: "",
      popup_delay: 0,
      popup_enabled: true,
      sound_enabled: false,
      collect_customer_data: false,
    };
    expect(webChatBody(base)).toMatchObject({ sound_enabled: false });
    // Web-only settings ride along so a mobile save keeps them.
    expect(webChatBody({ ...base, bot_avatar: "welcome", channels_enabled: ["whatsapp"] })).toMatchObject({ bot_avatar: "welcome", channels_enabled: ["whatsapp"] });
    expect(webChatBody({ ...base, logo: { uri: "file:///l.png", name: "l.png", type: "image/png" } })).toBeInstanceOf(FormData);
  });

  it("rejects a non-https OAuth url", async () => {
    mockFetch({ data: { url: "javascript:alert(1)" } });
    await expect(channelsApi.oauthUrl("instagram")).rejects.toBeTruthy();
  });
});

describe("automationsApi", () => {
  it("parses nested steps and [] trigger config", async () => {
    mockFetch({
      data: {
        id: UUID,
        name: "Welcome",
        is_active: true,
        trigger_type: "new_conversation",
        trigger_config: [],
        steps: [
          {
            type: "condition",
            data: { variable: "x", operator: "==", value: "1" },
            true: [{ type: "send_message", data: { text: "a" } }],
            false: [],
          },
        ],
        can_edit: true,
      },
    });
    const flow = await automationsApi.show(UUID);
    expect(flow.trigger_config).toEqual({ keywords: [], match_type: "contains", tag: "" });
    expect(countSteps(flow.steps)).toBe(2);
  });

  it("reopens a flow whose blank optional fields came back as null", async () => {
    mockFetch({
      data: {
        id: UUID,
        trigger_type: "keyword",
        trigger_config: { keywords: ["hi"], match_type: "contains" },
        steps: [
          { type: "handoff_ai", data: { custom_instruction: null } },
          { type: "condition", data: { variable: "x", operator: "==", value: null }, true: [], false: [] },
        ],
      },
    });
    const flow = await automationsApi.show(UUID);
    expect(flow.steps[0].data.custom_instruction).toBe("");
    expect(flow.steps[1].data.value).toBe("");
  });

  it("sends only the keys the trigger accepts", async () => {
    const config = { keywords: [" price ", ""], match_type: "exact" as const, tag: "vip" };
    expect(triggerConfigBody("keyword", config)).toEqual({ keywords: ["price"], match_type: "exact" });
    expect(triggerConfigBody("tag_added", config)).toEqual({ tag: "vip" });
    expect(triggerConfigBody("ig_comment", config)).toEqual({});

    const fetchMock = mockFetch({ data: { id: UUID, trigger_type: "keyword", trigger_config: {} } });
    await automationsApi.fromTemplate("welcome");
    expect(lastRequest(fetchMock).body).toEqual({ template: "welcome" });
  });
});

describe("analyticsApi", () => {
  it("tolerates [] for empty object sections", async () => {
    const fetchMock = mockFetch({
      data: {
        overview: { totalConversations: 12, medianFirstResponseSeconds: null },
        sentiment: [],
        sales: { hasOrders: false },
        csat: { average: null, ratedCount: 0 },
        timeline: [{ date: "Dec 10", conversations: 3, ai_messages: 5 }],
      },
    });
    const a = await analyticsApi.metrics("30d");
    expect(lastRequest(fetchMock).url).toContain("range=30d");
    expect(a.overview.totalConversations).toBe(12);
    expect(a.sentiment.positive).toBe(0);
    expect(a.timeline[0].human_messages).toBe(0);
    expect(a.channels).toEqual([]);
  });

  it("exports the CSV into the cache", async () => {
    expect(await analyticsApi.exportCsv("7d")).toBe("file:///cache/analytics-7d.csv");
  });
});
