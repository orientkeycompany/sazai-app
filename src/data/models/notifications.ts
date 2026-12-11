import { z } from "zod";

const text = z.string().nullish().transform((v) => v ?? "");
const count = z.number().nullish().transform((v) => v ?? 0);

export const NotificationTargetSchema = z.looseObject({
  kind: z.string(),
  id: z.union([z.string(), z.number()]).nullish().transform((v) => (v == null ? null : String(v))),
});
export type NotificationTarget = z.output<typeof NotificationTargetSchema>;

export const NotificationSchema = z.looseObject({
  id: z.string(),
  type: text,
  title: text,
  category: z
    .looseObject({ key: text, label: text, icon: text, tone: text })
    .nullish()
    .transform((v) => v ?? { key: "activity", label: "", icon: "", tone: "" }),
  target: NotificationTargetSchema.nullish().transform((v) => v ?? null),
  read_at: z.string().nullish().transform((v) => v ?? null),
  created_at: z.string().nullish().transform((v) => v ?? null),
});
export type AppNotification = z.output<typeof NotificationSchema>;

export const NotificationCategorySchema = z.looseObject({ key: z.string(), label: text, count });
export type NotificationCategory = z.output<typeof NotificationCategorySchema>;

export const NotificationExtrasSchema = z.looseObject({
  unread_count: count,
  categories: z.array(NotificationCategorySchema).nullish().transform((v) => v ?? []),
});

export const BadgesSchema = z.looseObject({
  waiting_conversations: count,
  pending_orders: count,
  unread_notifications: count,
});
export type Badges = z.output<typeof BadgesSchema>;

export const ChannelAuthSchema = z.looseObject({
  auth: z.string(),
  channel_data: z.string().nullish(),
});
export type ChannelAuth = z.output<typeof ChannelAuthSchema>;
