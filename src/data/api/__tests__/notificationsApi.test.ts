import { authApi } from "@/data/api/authApi";
import { parseCursorPage } from "@/data/api/cursor";
import { mobileEnvelope } from "@/data/api/httpClient";
import { notificationsApi } from "@/data/api/notificationsApi";
import { realtimeApi } from "@/data/api/realtimeApi";
import { ServerError } from "@/data/models/auth";
import { NotificationSchema } from "@/data/models/notifications";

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
  const fn = jest.fn(async () =>
    status === 204 ? new Response(null, { status }) : new Response(JSON.stringify(body), { status }),
  );
  global.fetch = fn as unknown as typeof fetch;
  return fn;
}

function lastRequest(fn: jest.Mock): { url: string; init: RequestInit } {
  const [url, init] = fn.mock.calls[fn.mock.calls.length - 1] as [string, RequestInit];
  return { url, init };
}

const NOTIFICATION = {
  id: "9b1c7d3e-1111-4a1a-9c1c-000000000001",
  type: "App\\Notifications\\OrderPlaced",
  title: "New order #1042",
  category: { label: "Orders", icon: "shopping-bag", tone: "success", key: "orders" },
  target: { kind: "order", id: "1042" },
  route: "https://app.test/orders?order=1042",
  read_at: null,
  created_at: "2026-12-11T09:00:00.000000Z",
};

describe("notificationsApi", () => {
  beforeEach(async () => {
    mockFetch({ data: { token: "tok_n", user: { id: 1, name: "Zana", email: "z@sazai.net", email_verified: true, workspace_id: 10 } } });
    await authApi.login("z@sazai.net", "secret123");
  });

  it("lists a cursor page with unread count and category chips", async () => {
    const fetchMock = mockFetch({
      data: [NOTIFICATION],
      unread_count: 3,
      categories: [{ key: "orders", label: "Orders", count: 3 }],
      links: {},
      meta: { next_cursor: "abc", per_page: 20 },
    });
    const page = await notificationsApi.list({ unreadOnly: true, category: "orders" }, "cur1");
    const { url } = lastRequest(fetchMock);
    expect(url).toContain("/api/mobile/v1/notifications?");
    expect(url).toContain("filter=unread");
    expect(url).toContain("category=orders");
    expect(url).toContain("cursor=cur1");
    expect(page.items[0].target).toEqual({ kind: "order", id: "1042" });
    expect(page.nextCursor).toBe("abc");
    expect(page.unreadCount).toBe(3);
    expect(page.categories[0].count).toBe(3);
  });

  it("omits the unread filter when showing all", async () => {
    const fetchMock = mockFetch({ data: [], meta: { next_cursor: null } });
    const page = await notificationsApi.list({});
    expect(lastRequest(fetchMock).url).not.toContain("filter=");
    expect(page.nextCursor).toBeNull();
    expect(page.categories).toEqual([]);
  });

  it("marks one, marks all and clears with the right verbs", async () => {
    const fetchMock = mockFetch(null, 204);
    await notificationsApi.markRead(NOTIFICATION.id);
    expect(lastRequest(fetchMock).url).toContain(`notifications/${NOTIFICATION.id}/read`);
    expect(lastRequest(fetchMock).init.method).toBe("PATCH");
    await notificationsApi.markAllRead();
    expect(lastRequest(fetchMock).url).toMatch(/notifications\/read$/);
    await notificationsApi.clearAll();
    expect(lastRequest(fetchMock).init.method).toBe("DELETE");
  });

  it("rejects a page whose items do not match the schema", () => {
    expect(() => parseCursorPage({ data: [{ title: "no id" }], meta: {} }, NotificationSchema)).toThrow(ServerError);
  });

  it("defaults a missing target to null", () => {
    const parsed = NotificationSchema.parse({ ...NOTIFICATION, target: null, category: null });
    expect(parsed.target).toBeNull();
    expect(parsed.category.key).toBe("activity");
  });
});

describe("realtimeApi", () => {
  beforeEach(async () => {
    mockFetch({ data: { token: "tok_r", user: { id: 1, name: "Zana", email: "z@sazai.net", email_verified: true, workspace_id: 10 } } });
    await authApi.login("z@sazai.net", "secret123");
  });

  it("reads tab badges", async () => {
    mockFetch({ data: { waiting_conversations: 2, pending_orders: 1, unread_notifications: 5 } });
    await expect(realtimeApi.badges()).resolves.toEqual({
      waiting_conversations: 2,
      pending_orders: 1,
      unread_notifications: 5,
    });
  });

  it("signs a private channel from the raw broadcast body", async () => {
    const fetchMock = mockFetch({ auth: "key:sig" });
    const auth = await realtimeApi.broadcastingAuth("123.456", "private-team.10");
    expect(auth.auth).toBe("key:sig");
    const { init } = lastRequest(fetchMock);
    expect(JSON.parse(String(init.body))).toEqual({ socket_id: "123.456", channel_name: "private-team.10" });
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer tok_r");
  });

  it("registers and removes push tokens and pings presence", async () => {
    const fetchMock = mockFetch(null, 204);
    const token = "f".repeat(64);
    await realtimeApi.registerPushToken(token, "android");
    expect(JSON.parse(String(lastRequest(fetchMock).init.body))).toEqual({ token, platform: "android" });
    await realtimeApi.deletePushToken(token);
    expect(lastRequest(fetchMock).init.method).toBe("DELETE");
    await realtimeApi.presencePing();
    expect(lastRequest(fetchMock).url).toContain("presence/ping");
  });

  it("sends FormData bodies without a JSON content type", async () => {
    const fetchMock = mockFetch({ data: {} });
    const form = new FormData();
    form.append("name", "x");
    await mobileEnvelope({ method: "POST", path: "products", body: form, authenticated: true });
    const { init } = lastRequest(fetchMock);
    expect(init.body).toBe(form);
    expect((init.headers as Record<string, string>)["Content-Type"]).toBeUndefined();
  });
});
