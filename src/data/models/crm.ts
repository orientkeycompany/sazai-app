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

export const ContactSummarySchema = z.looseObject({
  all: z.number().nullish().transform((v) => v ?? 0),
  needs_reply: z.number().nullish().transform((v) => v ?? 0),
  assigned_to_me: z.number().nullish().transform((v) => v ?? 0),
  can_manage: z.boolean().nullish().transform((v) => v ?? false),
  can_delete: z.boolean().nullish().transform((v) => v ?? false),
  limit: z.number().nullish(),
});
export type ContactSummary = z.output<typeof ContactSummarySchema>;
export const CONTACT_TABS = ["all", "needs_reply", "assigned_to_me"] as const;
export type ContactTab = (typeof CONTACT_TABS)[number];

export const COMMENT_DM_MODES = ["ai", "fixed"] as const;
export const CommentSettingsSchema = z.looseObject({
  enabled: z.boolean().nullish().transform((v) => v ?? false),
  keywords: z.array(z.string()).nullish().transform((v) => v ?? []),
  public_replies: z.array(z.string()).nullish().transform((v) => v ?? []),
  dm_mode: z.string().nullish().transform((v) => (v === "fixed" ? "fixed" : "ai") as (typeof COMMENT_DM_MODES)[number]),
  dm_message: text,
});
export type CommentSettings = z.output<typeof CommentSettingsSchema>;

export const POST_AUTOMATIONS = ["account", "custom", "off"] as const;
export type PostAutomation = (typeof POST_AUTOMATIONS)[number];

export const SocialPostSchema = z.looseObject({
  id: idStr,
  account_id: idStr,
  caption: text,
  thumbnail_url: z.string().nullish().transform((v) => v ?? null),
  permalink: z.string().nullish().transform((v) => v ?? null),
  posted_at: z.string().nullish().transform((v) => v ?? null),
  automation: z.string().nullish().transform((v) => (POST_AUTOMATIONS.includes(v as PostAutomation) ? (v as PostAutomation) : "account")),
  settings: CommentSettingsSchema.nullish().transform((v) => v ?? CommentSettingsSchema.parse({})),
  product: z.looseObject({ id: z.number(), name: text }).nullish().transform((v) => v ?? null),
  comments_count: z.number().nullish().transform((v) => v ?? 0),
});
export type SocialPost = z.output<typeof SocialPostSchema>;

export const PostsPageSchema = z.looseObject({
  posts: z.array(SocialPostSchema),
  next_cursor: z.string().nullish().transform((v) => v ?? null),
  can_manage: z.boolean().nullish().transform((v) => v ?? false),
});

export const CommentAccountSchema = z.looseObject({
  id: idStr,
  name: text,
  channel_type: text,
  status: text,
  settings: CommentSettingsSchema,
});
export type CommentAccount = z.output<typeof CommentAccountSchema>;
export const CommentAccountsSchema = z.looseObject({
  accounts: z.array(CommentAccountSchema),
  can_manage: z.boolean().nullish().transform((v) => v ?? false),
});
export type CommentAccounts = z.output<typeof CommentAccountsSchema>;

export const CAMPAIGN_STATUSES = ["all", "processing", "scheduled", "completed", "failed", "cancelled"] as const;
export type CampaignStatusFilter = (typeof CAMPAIGN_STATUSES)[number];
export const CAMPAIGN_SEGMENTS = ["all", "new", "previous", "vip"] as const;
export type CampaignSegment = (typeof CAMPAIGN_SEGMENTS)[number];

const count = z.coerce.number().nullish().transform((v) => v ?? 0);
export const CampaignSchema = z.looseObject({
  id: z.number(),
  name: text,
  status: text,
  segment: text,
  message: text,
  template_name: z.string().nullish().transform((v) => v ?? null),
  scheduled_at: z.string().nullish().transform((v) => v ?? null),
  started_at: z.string().nullish().transform((v) => v ?? null),
  completed_at: z.string().nullish().transform((v) => v ?? null),
  created_at: z.string().nullish().transform((v) => v ?? null),
  total_recipients: count,
  sent_count: count,
  delivered_count: count,
  read_count: count,
  failed_count: count,
  reply_count: count,
  delivery_rate: count,
  read_rate: count,
  reply_rate: count,
  progress: count,
  can_cancel: z.boolean().nullish().transform((v) => v ?? false),
});
export type Campaign = z.output<typeof CampaignSchema>;

export const CampaignDetailSchema = CampaignSchema.extend({
  recipients: z
    .array(
      z.looseObject({
        id: z.number(),
        name: text,
        phone: z.string().nullish(),
        status: text,
        sent_at: z.string().nullish(),
        replied_at: z.string().nullish(),
        error: z.string().nullish(),
      }),
    )
    .nullish()
    .transform((v) => v ?? []),
});
export type CampaignDetail = z.output<typeof CampaignDetailSchema>;

export const CampaignSummarySchema = z.looseObject({
  total_sent: count,
  total_replies: count,
  reply_rate: count,
  sending: count,
  scheduled: count,
  monthly_limit: count,
  monthly_remaining: count,
});
export type CampaignSummary = z.output<typeof CampaignSummarySchema>;

export const CampaignOptionsSchema = z.looseObject({
  templates: z.array(z.looseObject({ id: z.number(), name: text, body: text })).nullish().transform((v) => v ?? []),
  tags: z.array(z.string()).nullish().transform((v) => v ?? []),
  monthly_remaining: count,
  monthly_limit: count,
});
export type CampaignOptions = z.output<typeof CampaignOptionsSchema>;

export const TEMPLATE_CATEGORIES = ["MARKETING", "UTILITY", "AUTHENTICATION"] as const;
export const TemplateSchema = z.looseObject({
  id: z.number(),
  name: text,
  body: text,
  language: text,
  category: text,
  status: text,
  rejected_reason: z.string().nullish().transform((v) => v ?? null),
  can_submit: z.boolean().nullish().transform((v) => v ?? false),
});
export type Template = z.output<typeof TemplateSchema>;

export const TICKET_STATUSES = ["new", "open", "pending", "on_hold", "resolved", "closed"] as const;
export const TICKET_PRIORITIES = ["urgent", "high", "medium", "low"] as const;
export const TICKET_CATEGORIES = ["technical", "billing", "feature_request", "inquiry", "incident"] as const;

export const TicketSchema = z.looseObject({
  id: z.number(),
  number: z.union([z.string(), z.number()]).nullish().transform((v) => (v == null ? "" : String(v))),
  subject: text,
  description: z.string().nullish().transform((v) => v ?? null),
  status: text,
  priority: text,
  category: text,
  contact_name: z.string().nullish().transform((v) => v ?? null),
  conversation_id: idStr.nullish().transform((v) => v ?? null),
  assigned_user_id: z.number().nullish().transform((v) => v ?? null),
  assigned_name: z.string().nullish().transform((v) => v ?? null),
  sla_status: z.string().nullish().transform((v) => v ?? null),
  created_at: z.string().nullish().transform((v) => v ?? null),
});
export type Ticket = z.output<typeof TicketSchema>;

const Assignee = z.looseObject({ id: z.number(), name: text });
export const TicketStatsSchema = z.looseObject({
  active: count,
  escalated: count,
  sla_breached: count,
  unassigned: count,
});
export const TicketsPageSchema = z.looseObject({
  tickets: z.array(TicketSchema),
  next_cursor: z.string().nullish().transform((v) => v ?? null),
  can_manage: z.boolean().nullish().transform((v) => v ?? false),
  stats: TicketStatsSchema.nullish().transform((v) => v ?? null),
  assignees: z.array(Assignee).nullish().transform((v) => v ?? []),
});

export const TicketDetailSchema = z.looseObject({
  ticket: TicketSchema,
  can_manage: z.boolean().nullish().transform((v) => v ?? false),
  activities: z
    .array(z.looseObject({ id: z.number(), type: text, body: z.string().nullish(), author: z.string().nullish(), created_at: z.string().nullish() }))
    .nullish()
    .transform((v) => v ?? []),
  assignees: z.array(Assignee).nullish().transform((v) => v ?? []),
});
export type TicketDetail = z.output<typeof TicketDetailSchema>;
