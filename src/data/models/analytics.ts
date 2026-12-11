import { z } from "zod";

const text = z.string().nullish().transform((v) => v ?? "");
const num = z.coerce.number().nullish().transform((v) => v ?? 0);

export const ANALYTICS_RANGES = ["1d", "7d", "14d", "30d", "90d"] as const;
export type AnalyticsRange = (typeof ANALYTICS_RANGES)[number];

/** Laravel sends an empty PHP array as [] where an object is expected. */
const obj = <S extends z.ZodType>(schema: S) => z.preprocess((v) => (Array.isArray(v) || v == null ? {} : v), schema);
const list = <S extends z.ZodType>(item: S) => z.array(item).nullish().transform((v) => v ?? []);

export const AnalyticsSchema = z.looseObject({
  dates: obj(z.looseObject({ range: text, start: text, end: text })),
  overview: obj(
    z.looseObject({
      totalConversations: num,
      totalConversationsDiff: num,
      resolvedConversations: num,
      resolvedConversationsDiff: num,
      resolutionRatePct: num,
      resolutionRateDiff: num,
      medianFirstResponseSeconds: z.coerce.number().nullish().transform((v) => v ?? null),
      aiHandlingRatePct: num,
      totalMessages: num,
      aiMessages: num,
      humanMessages: num,
    }),
  ),
  ai: obj(z.looseObject({ handledCount: num, handoffCount: num, handoffRatePct: num })),
  channels: list(
    z.looseObject({
      name: text,
      channel_type: text,
      conversations_count: num,
      messages_count: num,
      resolution_rate: num,
      ai_handling_rate: num,
    }),
  ),
  timeline: list(z.looseObject({ date: text, conversations: num, resolved: num, ai_messages: num, human_messages: num })),
  hourly: list(z.looseObject({ label: text, count: num })),
  sentiment: obj(
    z.looseObject({ positive: num, neutral: num, escalated: num, positive_pct: num, neutral_pct: num, escalated_pct: num }),
  ),
  csat: obj(z.looseObject({ average: z.coerce.number().nullish().transform((v) => v ?? null), ratedCount: num })),
  teamPerformance: list(z.looseObject({ name: text, assigned_count: num, resolved_count: num, resolution_rate: num })),
  customers: obj(z.looseObject({ newContacts: num, activeContacts: num, returningContacts: num })),
  sales: obj(
    z.looseObject({
      hasOrders: z.boolean().nullish().transform((v) => v ?? false),
      currency: text,
      revenue: num,
      revenueDiff: num,
      orders: num,
      ordersDiff: num,
      averageOrder: num,
      aiOrderSharePct: num,
    }),
  ),
});
export type Analytics = z.output<typeof AnalyticsSchema>;
