import { authApi } from "@/data/api/authApi";
import { campaignsApi, contactBody, contactsApi, postsApi, templatesApi, ticketsApi } from "@/data/api/crmApi";
import { ServerError } from "@/data/models/auth";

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

describe("contactsApi", () => {
  it("sends the tab filter and omits it for all", async () => {
    const fn = mockFetch({ data: [], meta: { next_cursor: null } });
    await contactsApi.list("", undefined, "needs_reply");
    expect(lastRequest(fn).url).toContain("tab=needs_reply");
    await contactsApi.list("", undefined, "all");
    expect(lastRequest(fn).url).not.toContain("tab=");
  });

  it("builds a clean body with unique tags", () => {
    expect(contactBody({ full_name: " ", phone: " +964750 ", email: "", company: "Saz", notes: "", tags: "vip, vip ,new," })).toEqual({
      full_name: null,
      phone: "+964750",
      email: null,
      company: "Saz",
      notes: null,
      tags: ["vip", "new"],
    });
  });

  it("updates with PUT and deletes with DELETE", async () => {
    let fn = mockFetch({ data: { id: UUID, full_name: "Ari", phone: "1" } });
    await contactsApi.save(UUID, { full_name: "Ari", phone: "1", email: "", company: "", notes: "", tags: "" });
    expect(lastRequest(fn)).toMatchObject({ method: "PUT", url: expect.stringContaining(`contacts/${UUID}`) });
    fn = mockFetch(null, 204);
    await contactsApi.remove(UUID);
    expect(lastRequest(fn).method).toBe("DELETE");
  });
});

describe("contact import and ticket create", () => {
  it("uploads the CSV as csv_file and reads the counts", async () => {
    const fn = mockFetch({ data: { imported: 3, updated: "1", skipped: 2, errors: ["Row 4: Missing valid phone or email.", 7] } });
    const result = await contactsApi.importCsv({ uri: "file:///c.csv", name: "c.csv", type: "text/csv" });
    const body = lastRequest(fn).body as FormData;
    expect(body.get("csv_file")).toBeTruthy();
    expect(result).toEqual({ imported: 3, updated: 1, skipped: 2, errors: ["Row 4: Missing valid phone or email."] });
  });

  it("creates a ticket with a trimmed subject and null empty description", async () => {
    const fn = mockFetch({ data: { id: 12, number: 1012, subject: "Late", status: "new", priority: "high", category: "inquiry" } }, 201);
    const ticket = await ticketsApi.create({ contact_id: UUID, subject: " Late ", description: " ", priority: "high", category: "inquiry", assigned_user_id: null });
    expect(lastRequest(fn).body).toEqual({ contact_id: UUID, subject: "Late", description: null, priority: "high", category: "inquiry", assigned_user_id: null });
    expect(ticket.id).toBe(12);
  });
});

describe("postsApi", () => {
  it("parses the posts envelope and the manage flag", async () => {
    mockFetch({
      data: {
        posts: [{ id: 5, account_id: 2, caption: "New abaya", automation: "custom", settings: { enabled: true, dm_mode: "fixed", dm_message: "Hi" } }],
        next_cursor: "abc",
        can_manage: true,
      },
    });
    const page = await postsApi.list({ automation: "all" });
    expect(page.items[0]).toMatchObject({ id: "5", account_id: "2", automation: "custom" });
    expect(page.items[0].settings.dm_mode).toBe("fixed");
    expect(page.nextCursor).toBe("abc");
    expect(page.canManage).toBe(true);
  });

  it("drops enabled from a post update and clears the DM text in AI mode", async () => {
    const fn = mockFetch({ data: { id: "5", account_id: "2", automation: "custom" } });
    await postsApi.update("5", "custom", { enabled: true, keywords: [" price ", ""], public_replies: [], dm_mode: "ai", dm_message: "x" });
    expect(lastRequest(fn).body).toEqual({ automation: "custom", keywords: ["price"], public_replies: [], dm_mode: "ai", dm_message: null });
  });
});

describe("campaignsApi and templatesApi", () => {
  it("omits the all status filter", async () => {
    const fn = mockFetch({ data: [{ id: 1, name: "Eid", status: "completed", progress: "100" }], meta: { next_cursor: null } });
    const page = await campaignsApi.list({ status: "all", search: "" });
    expect(lastRequest(fn).url).not.toContain("status=");
    expect(page.items[0].progress).toBe(100);
  });

  it("cancels with POST", async () => {
    const fn = mockFetch({ data: { id: 3, name: "x", status: "cancelled" } });
    await campaignsApi.cancel(3);
    expect(lastRequest(fn)).toMatchObject({ method: "POST", url: expect.stringContaining("campaigns/3/cancel") });
  });

  it("snake-cases template names", async () => {
    const fn = mockFetch({ data: { id: 1, name: "eid_offer", status: "local" } }, 201);
    await templatesApi.create({ name: " Eid Offer! ", language: "en_US", body: " Hi ", category: "MARKETING" });
    expect(lastRequest(fn).body).toMatchObject({ name: "eid_offer", body: "Hi" });
  });
});

describe("ticketsApi", () => {
  it("parses tickets with stats from the first page", async () => {
    mockFetch({
      data: {
        tickets: [{ id: 9, number: 1009, subject: "Late order", status: "open", priority: "high", category: "inquiry" }],
        next_cursor: null,
        can_manage: true,
        stats: { active: 4, escalated: 1, sla_breached: 0, unassigned: 2 },
        assignees: [],
      },
    });
    const page = await ticketsApi.list({ status: "all", priority: "high", search: "" });
    expect(page.items[0].number).toBe("1009");
    expect(page.stats?.active).toBe(4);
  });

  it("rejects a malformed detail payload", async () => {
    mockFetch({ data: { ticket: { subject: "no id" } } });
    await expect(ticketsApi.show(9)).rejects.toBeInstanceOf(ServerError);
  });
});
