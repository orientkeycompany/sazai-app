import { authApi } from "@/data/api/authApi";
import { contactsApi, ordersApi } from "@/data/api/crmApi";
import { inboxApi, messageMediaUrl } from "@/data/api/inboxApi";
import { ServerError } from "@/data/models/auth";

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

const CONVERSATION = {
  id: "42",
  status: "open",
  is_ai_handled: true,
  is_unread: true,
  assigned_user_id: null,
  assignee: null,
  contact: { id: "9b1c7d3e-1111-4a1a-9c1c-000000000001", full_name: "Sara", phone: "+9647500000000", email: null, tags: ["vip"] },
  channel: { id: "acc-1", type: "whatsapp", name: "Shop WA" },
  last_message: { content: "Hi", type: "text", sender_type: "contact", is_internal_note: false },
  last_message_at: "2026-12-11T09:00:00+00:00",
};

const MESSAGE = {
  id: "100",
  conversation_id: "42",
  sender_type: "agent",
  sender_name: "Zana",
  type: "text",
  content: "Hello",
  media_url: null,
  delivery_status: "sent",
  is_internal_note: false,
  created_at: "2026-12-11T09:01:00+00:00",
};

describe("inboxApi", () => {
  beforeEach(async () => {
    mockFetch({ data: { token: "tok_i", user: { id: 1, name: "Zana", email: "z@sazai.net", email_verified: true, workspace_id: 10 } } });
    await authApi.login("z@sazai.net", "secret123");
  });

  it("lists conversations with folder counts and drops the 'all' filters", async () => {
    const fetchMock = mockFetch({ data: [CONVERSATION], counts: { all: 3, unread: 1 }, meta: { next_cursor: "c2" } });
    const page = await inboxApi.conversations({ folder: "all", channel: "all", search: "  sara " });
    const { url } = lastRequest(fetchMock);
    expect(url).not.toContain("folder=");
    expect(url).not.toContain("channel=");
    expect(url).toContain("search=sara");
    expect(page.items[0].contact?.tags).toEqual(["vip"]);
    expect(page.counts).toEqual({ all: 3, unread: 1 });
    expect(page.nextCursor).toBe("c2");
  });

  it("sends folder and channel filters, and null counts on later pages", async () => {
    const fetchMock = mockFetch({ data: [], meta: { next_cursor: null } });
    const page = await inboxApi.conversations({ folder: "waiting", channel: "instagram" }, "c2");
    expect(lastRequest(fetchMock).url).toContain("folder=waiting");
    expect(lastRequest(fetchMock).url).toContain("channel=instagram");
    expect(page.counts).toBeNull();
  });

  it("sends a JSON reply and parses the created message", async () => {
    const fetchMock = mockFetch({ data: MESSAGE }, 201);
    const sent = await inboxApi.send("42", { body: " Hello ", isInternalNote: true });
    const { url, init } = lastRequest(fetchMock);
    expect(url).toContain("inbox/conversations/42/messages");
    expect(JSON.parse(String(init.body))).toEqual({ body: "Hello", is_internal_note: true, resolve: false });
    expect(sent.id).toBe("100");
  });

  it("sends a product id with its caption and reads the linked product back", async () => {
    const fetchMock = mockFetch({ data: { ...MESSAGE, type: "image", media_url: "https://x/shoe.jpg", product_id: 7 } }, 201);
    const sent = await inboxApi.send("42", { body: "Shoe\n49.50 USD", productId: 7 });
    expect(JSON.parse(String(lastRequest(fetchMock).init.body))).toMatchObject({ body: "Shoe\n49.50 USD", product_id: 7 });
    expect(sent.product_id).toBe(7);
    expect(sent.type).toBe("image");
  });

  it("uploads attachments as multipart without a JSON content type", async () => {
    const fetchMock = mockFetch({ data: { ...MESSAGE, type: "image", media_url: "https://x/m.jpg" } }, 201);
    await inboxApi.send("42", { media: { uri: "file:///p.jpg", name: "p.jpg", type: "image/jpeg" }, resolve: true });
    const { init } = lastRequest(fetchMock);
    expect(init.body).toBeInstanceOf(FormData);
    expect((init.headers as Record<string, string>)["Content-Type"]).toBeUndefined();
  });

  it("assigns, unassigns and changes status with the right verbs", async () => {
    const fetchMock = mockFetch({ data: CONVERSATION });
    await inboxApi.assign("42", null);
    expect(lastRequest(fetchMock).init.method).toBe("PATCH");
    expect(JSON.parse(String(lastRequest(fetchMock).init.body))).toEqual({ user_id: null });
    await inboxApi.setStatus("42", "closed");
    expect(lastRequest(fetchMock).url).toContain("/status");
    await inboxApi.toggleAi("42");
    expect(lastRequest(fetchMock).url).toContain("/toggle-ai");
  });

  it("returns an AI suggestion", async () => {
    mockFetch({ data: { suggestion: "Sure, it ships today." } });
    await expect(inboxApi.suggestReply("42", { tone: "friendly" })).resolves.toBe("Sure, it ships today.");
  });

  it("treats an unconfigured GIF service as unavailable", async () => {
    mockFetch({ results: [], error: "not_configured" }, 503);
    await expect(inboxApi.gifs("thanks")).resolves.toEqual({ results: [], available: false });
  });

  it("still fails on other server errors", async () => {
    mockFetch({}, 500);
    await expect(inboxApi.gifs("")).rejects.toBeInstanceOf(ServerError);
  });

  it("only attaches the bearer token to API-hosted media", async () => {
    const remote = await inboxApi.mediaSource("https://cdn.example.com/a.jpg");
    expect(remote.headers).toBeUndefined();
    const own = await inboxApi.mediaSource(messageMediaUrl("100", "inbox-media/10/a.jpg") ?? "");
    expect(own.uri).toContain("/api/mobile/v1/inbox/media/100");
    expect(own.headers?.Authorization).toBe("Bearer tok_i");
  });

  it("never sends the token to look-alike hosts", async () => {
    const own = await inboxApi.mediaSource(messageMediaUrl("1", "x/a.jpg") ?? "");
    const host = own.uri.replace(/\/api\/.*$/, "").replace(/^https?:\/\//, "");
    for (const url of [`http://${host}.evil.com/x.gif`, `http://${host}@evil.com/x.gif`, `http://${host}evil/x.gif`]) {
      expect((await inboxApi.mediaSource(url)).headers).toBeUndefined();
    }
  });

  it("keeps remote media URLs as they are", () => {
    expect(messageMediaUrl("1", "https://x/y.png")).toBe("https://x/y.png");
    expect(messageMediaUrl("1", null)).toBeNull();
  });
});

describe("crm clients", () => {
  beforeEach(async () => {
    mockFetch({ data: { token: "tok_c", user: { id: 1, name: "Zana", email: "z@sazai.net", email_verified: true, workspace_id: 10 } } });
    await authApi.login("z@sazai.net", "secret123");
  });

  it("reads a contact with its recent conversations", async () => {
    mockFetch({
      data: {
        id: "c-1",
        full_name: "Sara",
        email: null,
        phone: "+9647500000000",
        tags: [],
        opted_out: false,
        conversations: [{ id: 42, channel: "whatsapp", status: "open", messages_count: 4 }],
        messages_count: 4,
      },
    });
    const contact = await contactsApi.show("c-1");
    expect(contact.conversations[0].id).toBe("42");
    expect(contact.messages_count).toBe(4);
  });

  it("toggles opt-out", async () => {
    const fetchMock = mockFetch({ data: { id: "c-1", full_name: "Sara", opted_out: true } });
    const contact = await contactsApi.toggleOptOut("c-1");
    expect(lastRequest(fetchMock).url).toContain("contacts/c-1/opt-out");
    expect(contact.opted_out).toBe(true);
  });

  it("searches orders", async () => {
    const fetchMock = mockFetch({
      data: [{ id: 7, order_number: 1042, status: "pending", customer_name: "Sara", total: "25.5", currency: "USD" }],
      meta: { next_cursor: null },
    });
    const page = await ordersApi.list({ search: "+9647500000000", status: "all" });
    expect(lastRequest(fetchMock).url).not.toContain("status=");
    expect(page.items[0].order_number).toBe("1042");
    expect(page.items[0].total).toBe(25.5);
  });
});
