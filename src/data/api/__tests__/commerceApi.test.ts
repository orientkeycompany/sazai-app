import { authApi } from "@/data/api/authApi";
import { ordersApi } from "@/data/api/crmApi";
import { productForm, productsApi } from "@/data/api/productsApi";
import { oauthSucceeded, safeOAuthUrl, storesApi } from "@/data/api/storesApi";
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

function lastRequest(fn: jest.Mock): { url: string; init: RequestInit } {
  const [url, init] = fn.mock.calls[fn.mock.calls.length - 1] as [string, RequestInit];
  return { url, init };
}

const ORDER = {
  id: 7,
  order_number: 1042,
  status: "pending",
  allowed_transitions: ["confirmed", "cancelled"],
  customer_name: "Sara",
  customer_phone: "+9647500000000",
  subtotal: "20.00",
  delivery_fee: 5,
  total: 25,
  currency: "IQD",
  external_order_id: 99,
  items: [{ id: 1, product_id: 3, name: "Wallet", unit_price: 10, quantity: 2, line_total: 20 }],
  created_at: "2026-12-11T09:00:00+00:00",
  confirmed_at: null,
};

const PRODUCT = {
  id: 3,
  sku: "WAL-001",
  name: "Wallet",
  description: null,
  category: "Accessories",
  price: 25000,
  stock_quantity: 4,
  image_url: null,
  is_active: true,
};

const STORE = {
  id: 5,
  name: "My shop",
  platform: "shopify",
  domain: "shop.myshopify.com",
  status: "active",
  can_push_orders: true,
  push_orders: false,
  is_syncing: false,
  last_synced_at: null,
};

beforeEach(async () => {
  mockFetch({ data: { token: "tok_c", user: { id: 1, name: "Zana", email: "z@sazai.net", email_verified: true, workspace_id: 10 } } });
  await authApi.login("z@sazai.net", "secret123");
});

describe("ordersApi", () => {
  it("parses the summary from the first page only", async () => {
    const fetchMock = mockFetch({
      data: [ORDER],
      summary: { month_orders: 4, month_revenue: "100.5", average_order: 25.13, ai_share: 50, currency: "IQD", status_counts: { pending: 2 }, can_manage: true },
      meta: { next_cursor: "c2" },
    });
    const page = await ordersApi.list({ status: "pending", search: " sara " });
    expect(lastRequest(fetchMock).url).toContain("status=pending");
    expect(lastRequest(fetchMock).url).toContain("search=sara");
    expect(page.summary?.month_revenue).toBe(100.5);
    expect(page.summary?.status_counts.pending).toBe(2);
    expect(page.items[0].external_order_id).toBe("99");

    mockFetch({ data: [ORDER], meta: { next_cursor: null } });
    expect((await ordersApi.list({}, "c2")).summary).toBeNull();

    // An empty Laravel collection arrives as [].
    mockFetch({ data: [], summary: { month_orders: 0, status_counts: [], can_manage: true }, meta: { next_cursor: null } });
    expect((await ordersApi.list({})).summary?.status_counts).toEqual({});
  });

  it("shows an order and patches its status", async () => {
    mockFetch({ data: ORDER });
    expect((await ordersApi.show(7)).items[0].line_total).toBe(20);

    const fetchMock = mockFetch({ data: { ...ORDER, status: "confirmed" } });
    const order = await ordersApi.updateStatus(7, "confirmed");
    const { url, init } = lastRequest(fetchMock);
    expect(url).toMatch(/\/orders\/7\/status$/);
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(String(init.body))).toEqual({ status: "confirmed" });
    expect(order.status).toBe("confirmed");
  });

  it("surfaces a refused transition as the server message", async () => {
    mockFetch({ error: { code: "INVALID_TRANSITION", message: "Cannot move a delivered order." } }, 422);
    await expect(ordersApi.updateStatus(7, "pending")).rejects.toMatchObject({ serverMessage: "Cannot move a delivered order." });
  });
});

describe("productsApi", () => {
  it("lists with filters and drops 'all' stock", async () => {
    const fetchMock = mockFetch({ data: [PRODUCT], meta: { next_cursor: null } });
    const page = await productsApi.list({ search: "wal", category: "Accessories", stock: "all" });
    const { url } = lastRequest(fetchMock);
    expect(url).toContain("category=Accessories");
    expect(url).not.toContain("stock=");
    expect(page.items[0].stock_quantity).toBe(4);
  });

  it("sends every field on save so nothing is wiped", () => {
    const form = productForm({
      name: " Wallet ",
      price: "25000",
      sku: "",
      stock: "",
      category: "Accessories",
      description: "",
      isActive: false,
      removeImage: true,
    });
    expect(Object.fromEntries(form.entries())).toEqual({
      name: "Wallet",
      price: "25000",
      sku: "",
      stock_quantity: "",
      category: "Accessories",
      description: "",
      is_active: "0",
      remove_image: "1",
    });
  });

  it("posts updates to products/{id} as multipart", async () => {
    const fetchMock = mockFetch({ data: PRODUCT });
    await productsApi.save(3, { name: "Wallet", price: "1", sku: "", stock: "", category: "", description: "", isActive: true });
    const { url, init } = lastRequest(fetchMock);
    expect(url).toMatch(/\/products\/3$/);
    expect(init.method).toBe("POST");
    expect(init.body).toBeInstanceOf(FormData);
  });

  it("parses summary and import results", async () => {
    mockFetch({ data: { active: 3, hidden: 1, out_of_stock: 0, low_stock: 1, no_photo: 2, low_stock_threshold: 5, categories: ["A"], currency: "IQD", can_manage: true } });
    expect((await productsApi.summary()).categories).toEqual(["A"]);

    mockFetch({ data: { created: 2, updated: 1, skipped: 0, errors: [], message: "2 added" } });
    expect((await productsApi.importWebsite("https://shop.example")).created).toBe(2);
  });

  it("downloads the template with the session token", async () => {
    const legacy = jest.requireMock("expo-file-system/legacy") as { downloadAsync: jest.Mock };
    const uri = await productsApi.downloadTemplate();
    expect(uri).toBe("file:///cache/catalog-template.csv");
    const [url, , options] = legacy.downloadAsync.mock.calls[0] as [string, string, { headers: Record<string, string> }];
    expect(url).toMatch(/\/api\/mobile\/v1\/products\/template$/);
    expect(options.headers.Authorization).toBe("Bearer tok_c");
  });
});

describe("storesApi", () => {
  it("connects with only filled credentials", async () => {
    const fetchMock = mockFetch({ data: STORE }, 201);
    await storesApi.connect({ platform: "odoo", storeUrl: " erp.example.com ", credentials: { database: "db", login: " ", api_key: "k" } });
    const body = JSON.parse(String(lastRequest(fetchMock).init.body));
    expect(body).toMatchObject({ platform: "odoo", store_url: "erp.example.com", credentials: { database: "db", api_key: "k" } });
    expect(body.credentials).not.toHaveProperty("login");
    expect(body).not.toHaveProperty("permission_confirmed");
  });

  it("updates without platform, store_url or empty credentials", async () => {
    const fetchMock = mockFetch({ data: STORE });
    await storesApi.update(5, { name: "Shop", pushOrders: true, credentials: { access_token: "" } });
    const { url, init } = lastRequest(fetchMock);
    expect(url).toMatch(/\/stores\/5$/);
    expect(init.method).toBe("PUT");
    expect(JSON.parse(String(init.body))).toEqual({ name: "Shop", push_orders: true });
  });

  it("parses the overview and the bridge pair code", async () => {
    mockFetch({ data: { stores: [STORE], logs: [{ name: "My shop", status: "success", imported: 3, updated: 0, failed: 0 }], can_manage: true } });
    const overview = await storesApi.overview();
    expect(overview.stores[0].domain).toBe("shop.myshopify.com");
    expect(overview.logs[0].imported).toBe(3);

    mockFetch({ data: { pairing_code: "AB12CD", expires_at: "2026-12-11T10:00:00+00:00", device_id: 1, store_id: 2 } }, 201);
    expect((await storesApi.pair()).pairing_code).toBe("AB12CD");
  });

  it("only accepts plain https OAuth URLs", async () => {
    expect(safeOAuthUrl("https://shop.myshopify.com/admin/oauth?x=1")).toContain("myshopify");
    for (const bad of ["http://shop.com", "https://user@evil.com", "https://a:b@evil.com/x", "javascript:alert(1)", 5]) {
      expect(() => safeOAuthUrl(bad)).toThrow(ServerError);
    }
    mockFetch({ data: { url: "http://insecure.example" } });
    await expect(storesApi.oauthUrl("shopify", "shop")).rejects.toBeInstanceOf(ServerError);
  });

  it("reads the OAuth callback", () => {
    expect(oauthSucceeded("sazai://oauth/callback?status=ok&provider=shopify", "shopify")).toBe(true);
    expect(oauthSucceeded("sazai://oauth/callback?status=ok&provider=shopify", "woocommerce")).toBe(false);
    expect(oauthSucceeded("sazai://oauth/callback?status=error&provider=shopify", "shopify")).toBe(false);
    expect(oauthSucceeded("https://evil.com/oauth/callback?status=ok&provider=shopify", "shopify")).toBe(false);
  });
});

describe("asciiNumber", () => {
  it("normalizes Arabic-Indic digits and decimal commas", () => {
    const { asciiNumber } = jest.requireActual("@/core/utils/money") as typeof import("@/core/utils/money");
    expect(asciiNumber("٢٥٠٠٠")).toBe("25000");
    expect(asciiNumber("12,50")).toBe("12.50");
    expect(asciiNumber("۱۲٫۵")).toBe("12.5");
  });
});
