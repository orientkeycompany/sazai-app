import { authApi } from "@/data/api/authApi";
import { workspaceApi } from "@/data/api/workspaceApi";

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

async function seedToken(): Promise<void> {
  global.fetch = jest.fn(async () =>
    new Response(
      JSON.stringify({
        data: {
          token: "tok_ws_test",
          user: {
            id: 1,
            name: "Zana",
            email: "zana@sazai.net",
            email_verified: true,
            workspace_id: 10,
            workspace_name: "Shop A",
          },
        },
      }),
      { status: 200 },
    ),
  ) as unknown as typeof fetch;
  await authApi.login("zana@sazai.net", "secret123");
}

describe("workspaceApi", () => {
  beforeEach(async () => {
    await seedToken();
  });

  it("lists workspaces", async () => {
    global.fetch = jest.fn(async () =>
      new Response(
        JSON.stringify({
          data: {
            workspaces: [
              { id: 10, name: "Shop A", roleLabel: "Owner", isCurrent: true },
              { id: 20, name: "Shop B", roleLabel: "Admin", isCurrent: false },
            ],
          },
        }),
        { status: 200 },
      ),
    ) as unknown as typeof fetch;

    const list = await workspaceApi.listWorkspaces();
    expect(list).toHaveLength(2);
    expect(list[0].isCurrent).toBe(true);
  });

  it("sends X-Workspace-Id when completing current workspace business", async () => {
    let capturedHeaders: Record<string, string> = {};
    global.fetch = jest.fn(async (_url, init) => {
      capturedHeaders = (init?.headers ?? {}) as Record<string, string>;
      return new Response(
        JSON.stringify({
          data: {
            id: 1,
            name: "Zana",
            email: "zana@sazai.net",
            email_verified: true,
            workspace_id: 10,
            workspace_name: "Shop A",
            workspace_setup_required: false,
          },
        }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;

    await workspaceApi.saveBusiness(
      {
        name: "Shop A",
        country: "Iraq",
        timezone: "Asia/Baghdad",
        ai_language_preference: "ckb",
        currency: "IQD",
      },
      false,
      10,
    );

    expect(capturedHeaders["X-Workspace-Id"]).toBe("10");
  });

  it("switches, renames, leaves, and deletes workspaces", async () => {
    const userPayload = {
      id: 1,
      name: "Zana",
      email: "zana@sazai.net",
      email_verified: true,
      workspace_id: 20,
      workspace_name: "Shop B",
    };
    global.fetch = jest.fn(async () =>
      new Response(JSON.stringify({ data: userPayload }), { status: 200 }),
    ) as unknown as typeof fetch;

    expect((await workspaceApi.switchWorkspace(20)).workspace_id).toBe(20);
    expect((await workspaceApi.renameWorkspace(20, "Shop B")).workspace_name).toBe(
      "Shop B",
    );
    expect((await workspaceApi.leaveWorkspace(20)).workspace_id).toBe(20);
    expect((await workspaceApi.deleteWorkspace(20)).workspace_id).toBe(20);
  });

  it("loads and updates full company settings", async () => {
    const companyPayload = {
      team: {
        id: 10,
        name: "Shop A",
        slug: "shop-a",
        website_url: "https://shopa.example.com",
        phone_number: "+9647500000000",
        industry: "E-Commerce & Retail",
        company_size: "1-10 employees",
        country: "Iraq",
        timezone: "Asia/Baghdad",
        currency: "IQD",
        business_description: "Electronics store",
      },
      industries: ["E-Commerce & Retail"],
      company_sizes: ["1-10 employees"],
      currencies: ["USD", "IQD"],
      timezones: ["Asia/Baghdad"],
      can_manage: true,
    };

    global.fetch = jest.fn(async () =>
      new Response(JSON.stringify({ data: companyPayload }), { status: 200 }),
    ) as unknown as typeof fetch;

    const loaded = await workspaceApi.getCompanySettings();
    expect(loaded.team.name).toBe("Shop A");
    expect(loaded.can_manage).toBe(true);

    const updated = await workspaceApi.updateCompanySettings({
      name: "Shop A",
      timezone: "Asia/Baghdad",
      currency: "IQD",
      country: "Iraq",
      industry: "E-Commerce & Retail",
      company_size: "1-10 employees",
      website_url: "https://shopa.example.com",
      phone_number: "+9647500000000",
      business_description: "Electronics store",
    });
    expect(updated.team.currency).toBe("IQD");
  });
});
