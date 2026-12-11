import { z } from "zod";

const text = z.string().nullish().transform((v) => v ?? "");
const maybe = z.string().nullish().transform((v) => v ?? null);
const num = z.coerce.number().nullish().transform((v) => v ?? 0);

export const ORDER_STATUSES = ["pending", "confirmed", "shipped", "delivered", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** KPIs sent with the first orders page only. */
export const OrderSummarySchema = z.looseObject({
  month_orders: num,
  month_revenue: num,
  average_order: num,
  ai_share: num,
  currency: text,
  // Laravel serializes an empty collection as [] rather than {}.
  status_counts: z
    .preprocess((v) => (Array.isArray(v) ? {} : v), z.record(z.string(), z.coerce.number()).nullish())
    .transform((v) => v ?? {}),
  can_manage: z.boolean().nullish().transform((v) => v ?? false),
});
export type OrderSummary = z.output<typeof OrderSummarySchema>;

export const STOCK_FILTERS = ["all", "in_stock", "low", "out", "hidden"] as const;
export type StockFilter = (typeof STOCK_FILTERS)[number];

export const ProductSchema = z.looseObject({
  id: z.number(),
  sku: maybe,
  name: text,
  description: maybe,
  category: maybe,
  price: num,
  stock_quantity: z.number().nullish().transform((v) => v ?? null),
  image_url: maybe,
  is_active: z.boolean().nullish().transform((v) => v ?? true),
  source: maybe,
  updated_at: maybe,
});
export type Product = z.output<typeof ProductSchema>;

export const ProductSummarySchema = z.looseObject({
  active: num,
  hidden: num,
  out_of_stock: num,
  low_stock: num,
  no_photo: num,
  low_stock_threshold: num,
  categories: z.array(z.string()).nullish().transform((v) => v ?? []),
  currency: text,
  can_manage: z.boolean().nullish().transform((v) => v ?? false),
});
export type ProductSummary = z.output<typeof ProductSummarySchema>;

export const ImportResultSchema = z.looseObject({
  created: num,
  updated: num,
  skipped: num,
  errors: z.array(z.string()).nullish().transform((v) => v ?? []),
  message: text,
});
export type ImportResult = z.output<typeof ImportResultSchema>;

/** Platforms the editor can connect; `bridge` pairs through a code instead. */
export const STORE_PLATFORMS = ["shopify", "woocommerce", "website", "odoo", "erpnext", "custom"] as const;
export type StorePlatform = (typeof STORE_PLATFORMS)[number];

/** Credential fields per platform, mirroring the backend's SaveStoreRequest::FIELDS. */
export const STORE_FIELDS: Record<StorePlatform, readonly string[]> = {
  shopify: ["access_token"],
  woocommerce: ["consumer_key", "consumer_secret"],
  website: [],
  odoo: ["database", "login", "api_key"],
  erpnext: ["api_key", "api_secret"],
  custom: ["api_key", "products_endpoint", "orders_endpoint", "health_check_url"],
};

export const OAUTH_PLATFORMS = ["shopify", "woocommerce"] as const;
export type OAuthPlatform = (typeof OAUTH_PLATFORMS)[number];

export const StoreSchema = z.looseObject({
  id: z.number(),
  name: text,
  platform: text,
  domain: maybe,
  status: text,
  can_push_orders: z.boolean().nullish().transform((v) => v ?? false),
  push_orders: z.boolean().nullish().transform((v) => v ?? false),
  is_syncing: z.boolean().nullish().transform((v) => v ?? false),
  last_synced_at: maybe,
});
export type Store = z.output<typeof StoreSchema>;

export const StoresOverviewSchema = z.looseObject({
  stores: z.array(StoreSchema).nullish().transform((v) => v ?? []),
  logs: z
    .array(
      z.looseObject({
        name: maybe,
        status: text,
        imported: num,
        updated: num,
        failed: num,
        created_at: maybe,
      }),
    )
    .nullish()
    .transform((v) => v ?? []),
  can_manage: z.boolean().nullish().transform((v) => v ?? false),
});
export type StoresOverview = z.output<typeof StoresOverviewSchema>;
export type StoreSyncLog = StoresOverview["logs"][number];

export const PairCodeSchema = z.looseObject({
  pairing_code: z.string().min(1),
  expires_at: z.string(),
});
export type PairCode = z.output<typeof PairCodeSchema>;
