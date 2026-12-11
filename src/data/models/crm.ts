import { z } from "zod";

const text = z.string().nullish().transform((v) => v ?? "");
const idStr = z.union([z.string(), z.number()]).transform(String);
const amount = z.coerce.number().nullish().transform((v) => v ?? 0);

export const ContactSchema = z.looseObject({
  id: idStr,
  full_name: text,
  email: z.string().nullish().transform((v) => v ?? null),
  phone: z.string().nullish().transform((v) => v ?? null),
  company: z.string().nullish().transform((v) => v ?? null),
  notes: z.string().nullish().transform((v) => v ?? null),
  tags: z.array(z.string()).nullish().transform((v) => v ?? []),
  opted_out: z.boolean().nullish().transform((v) => v ?? false),
  created_at: z.string().nullish(),
  conversations_count: z.number().nullish().transform((v) => v ?? 0),
  channels: z.array(z.string()).nullish().transform((v) => v ?? []),
  latest_message: z.string().nullish().transform((v) => v ?? null),
  latest_message_at: z.string().nullish().transform((v) => v ?? null),
});
export type Contact = z.output<typeof ContactSchema>;

export const ContactDetailSchema = ContactSchema.extend({
  conversations: z
    .array(
      z.looseObject({
        id: idStr,
        channel: z.string().nullish(),
        status: text,
        ai_handled: z.boolean().nullish(),
        messages_count: z.number().nullish(),
        last_message: z.string().nullish(),
        last_message_at: z.string().nullish(),
      }),
    )
    .nullish()
    .transform((v) => v ?? []),
  messages_count: z.number().nullish().transform((v) => v ?? 0),
});
export type ContactDetail = z.output<typeof ContactDetailSchema>;

export const OrderSchema = z.looseObject({
  id: z.number(),
  order_number: z.union([z.string(), z.number()]).nullish().transform((v) => (v == null ? "" : String(v))),
  status: text,
  allowed_transitions: z.array(z.string()).nullish().transform((v) => v ?? []),
  source: z.string().nullish(),
  customer_name: text,
  customer_phone: z.string().nullish().transform((v) => v ?? null),
  delivery_address: z.string().nullish(),
  city: z.string().nullish(),
  notes: z.string().nullish(),
  subtotal: amount,
  delivery_fee: amount,
  total: amount,
  currency: text,
  contact_id: idStr.nullish().transform((v) => v ?? null),
  conversation_id: idStr.nullish().transform((v) => v ?? null),
  channel_type: z.string().nullish(),
  items: z
    .array(
      z.looseObject({
        id: z.number(),
        product_id: z.number().nullish(),
        name: text,
        sku: z.string().nullish(),
        unit_price: amount,
        quantity: z.number().nullish().transform((v) => v ?? 0),
        line_total: amount,
      }),
    )
    .nullish()
    .transform((v) => v ?? []),
  external_order_id: z.union([z.string(), z.number()]).nullish().transform((v) => (v == null ? null : String(v))),
  external_sync_error: z.string().nullish().transform((v) => v ?? null),
  created_at: z.string().nullish().transform((v) => v ?? null),
  confirmed_at: z.string().nullish().transform((v) => v ?? null),
  shipped_at: z.string().nullish().transform((v) => v ?? null),
  delivered_at: z.string().nullish().transform((v) => v ?? null),
  cancelled_at: z.string().nullish().transform((v) => v ?? null),
});
export type Order = z.output<typeof OrderSchema>;
