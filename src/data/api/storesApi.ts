import { parseOrThrow } from "@/data/api/cursor";
import { mobileRequest } from "@/data/api/httpClient";
import { ServerError } from "@/data/models/auth";
import {
  PairCodeSchema,
  StoreSchema,
  StoresOverviewSchema,
  type OAuthPlatform,
  type PairCode,
  type Store,
  type StorePlatform,
  type StoresOverview,
} from "@/data/models/commerce";

export interface ConnectStoreInput {
  platform: StorePlatform;
  storeUrl: string;
  name?: string;
  pushOrders?: boolean;
  permissionConfirmed?: boolean;
  credentials: Record<string, string>;
}

export interface UpdateStoreInput {
  name?: string;
  pushOrders?: boolean;
  credentials: Record<string, string>;
}

/** Drops blank values: the backend requires every credential it receives. */
function filled(credentials: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(credentials)
      .map(([k, v]) => [k, v.trim()] as const)
      .filter(([, v]) => v.length > 0),
  );
}

/** OAuth start URLs must be plain https with a host and no user info (RN's URL lacks host getters). */
export function safeOAuthUrl(raw: unknown): string {
  if (typeof raw !== "string" || !/^https:\/\/[^/?#@\s:]+(:\d+)?([/?#]|$)/i.test(raw)) throw new ServerError();
  return raw;
}

const path = (id: number) => `stores/${id}`;
const store = (data: unknown) => parseOrThrow(StoreSchema, data);

export const storesApi = {
  async overview(): Promise<StoresOverview> {
    return parseOrThrow(StoresOverviewSchema, await mobileRequest({ method: "GET", path: "stores", authenticated: true }));
  },

  async connect(input: ConnectStoreInput): Promise<Store> {
    const credentials = filled(input.credentials);
    return store(
      await mobileRequest({
        method: "POST",
        path: "stores",
        authenticated: true,
        timeoutMs: 45_000,
        body: {
          platform: input.platform,
          store_url: input.storeUrl.trim(),
          name: input.name?.trim() || null,
          push_orders: Boolean(input.pushOrders),
          ...(input.platform === "website" ? { permission_confirmed: Boolean(input.permissionConfirmed) } : {}),
          ...(Object.keys(credentials).length ? { credentials } : {}),
        },
      }),
    );
  },

  // platform and store_url are prohibited on update.
  async update(id: number, input: UpdateStoreInput): Promise<Store> {
    const credentials = filled(input.credentials);
    return store(
      await mobileRequest({
        method: "PUT",
        path: path(id),
        authenticated: true,
        timeoutMs: 45_000,
        body: {
          name: input.name?.trim() || null,
          ...(input.pushOrders === undefined ? {} : { push_orders: input.pushOrders }),
          ...(Object.keys(credentials).length ? { credentials } : {}),
        },
      }),
    );
  },

  async test(id: number): Promise<void> {
    await mobileRequest({ method: "POST", path: `${path(id)}/test`, authenticated: true, timeoutMs: 45_000 });
  },

  async sync(id: number): Promise<void> {
    await mobileRequest({ method: "POST", path: `${path(id)}/sync`, authenticated: true });
  },

  async remove(id: number): Promise<void> {
    await mobileRequest({ method: "DELETE", path: path(id), authenticated: true });
  },

  async pair(): Promise<PairCode> {
    return parseOrThrow(PairCodeSchema, await mobileRequest({ method: "POST", path: "stores/bridge/pair-code", authenticated: true }));
  },

  async oauthUrl(platform: OAuthPlatform, storeUrl: string): Promise<string> {
    const data = await mobileRequest({
      method: "POST",
      path: `stores/${platform}/oauth-url`,
      body: { store_url: storeUrl.trim() },
      authenticated: true,
    });
    return safeOAuthUrl(data.url);
  },
};

/** True when the OAuth redirect reports success for `platform`. */
export function oauthSucceeded(redirect: string, platform: OAuthPlatform): boolean {
  const match = /^sazai:\/\/oauth\/callback\?([^#]*)/.exec(redirect);
  if (!match) return false;
  const params: Record<string, string> = {};
  for (const pair of match[1].split("&")) {
    const [k, v = ""] = pair.split("=");
    if (k) params[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, " "));
  }
  return params.provider === platform && params.status === "ok";
}
