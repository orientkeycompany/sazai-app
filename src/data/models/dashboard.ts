import { z } from "zod";

const count = z.number().nullish().transform((v) => v ?? 0);
const amount = z.coerce.number().nullish().transform((v) => v ?? 0);

const ProductRef = z.looseObject({
  id: z.number(),
  name: z.string().nullish().transform((v) => v ?? ""),
  stock_quantity: z.number().nullish(),
});

export const DashboardSchema = z.looseObject({
  currency: z.string().nullish().transform((v) => v ?? "USD"),
  today: z
    .looseObject({
      new_chats: count,
      new_chats_delta: count,
      orders: count,
      sales: amount,
      sales_delta: amount,
      ai_resolved: count,
      resolved: count,
    })
    .nullish(),
  waiting_chats: count,
  pending_orders: count,
  latest_orders: z
    .array(
      z.looseObject({
        id: z.number(),
        number: z.union([z.string(), z.number()]).transform(String),
        customer: z.string().nullish().transform((v) => v ?? ""),
        status: z.string().nullish().transform((v) => v ?? ""),
        total: amount,
        currency: z.string().nullish().transform((v) => v ?? ""),
      }),
    )
    .nullish()
    .transform((v) => v ?? []),
  top_products: z
    .array(z.looseObject({ product: ProductRef, units: count }))
    .nullish()
    .transform((v) => v ?? []),
  low_stock: z
    .array(ProductRef)
    .nullish()
    .transform((v) => v ?? []),
  credits_used: count,
  credit_limit: z.number().nullish(),
  unread_notifications: count,
});

export type Dashboard = z.infer<typeof DashboardSchema>;
