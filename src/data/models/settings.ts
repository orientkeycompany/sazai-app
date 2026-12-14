import { z } from "zod";

const flag = (fallback: boolean) => z.boolean().nullish().transform((v) => v ?? fallback);
const text = z.string().nullish().transform((v) => v ?? "");
const count = z.number().nullish().transform((v) => v ?? 0);
const money = z.coerce.number().nullish().transform((v) => v ?? 0);
const strings = z.array(z.string()).nullish().transform((v) => v ?? []);
const idStr = z.union([z.string(), z.number()]).transform(String);
const rows = <T extends z.ZodType>(item: T) =>
  z.array(item).nullish().transform((v) => v ?? []);

export const ChoiceSchema = z.looseObject({ id: z.number(), name: text });
export type Choice = z.infer<typeof ChoiceSchema>;

/* ---------- Profile & notifications ---------- */

export const ProfileOptionsSchema = z.looseObject({
  languages: rows(z.looseObject({ code: z.string(), label: z.string() })),
  timezones: strings,
});
export type ProfileOptions = z.infer<typeof ProfileOptionsSchema>;

const FlagMap = z
  .record(z.string(), z.boolean())
  .nullish()
  .transform((v) => v ?? {});

export const NotificationPrefsSchema = z.looseObject({
  email: FlagMap,
  in_app: FlagMap,
  push: FlagMap,
  sound_enabled: flag(true),
  sound_volume: z
    .number()
    .nullish()
    .transform((v) => Math.round(Math.min(100, Math.max(0, v ?? 60)))),
  sound_tone: z.string().nullish().transform((v) => v ?? "classic"),
  quiet_hours_enabled: flag(false),
  quiet_hours_start: z.string().nullish().transform((v) => v ?? "22:00"),
  quiet_hours_end: z.string().nullish().transform((v) => v ?? "08:00"),
  quiet_hours_mute_sound: flag(true),
  quiet_hours_suppress_push: flag(true),
});
export type NotificationPrefs = z.infer<typeof NotificationPrefsSchema>;

export const AvatarPresetsSchema = z.looseObject({ presets: rows(z.looseObject({ path: z.string(), label: text })) });

/* ---------- Security ---------- */

export const SecurityOverviewSchema = z.looseObject({
  can_manage_two_factor: flag(false),
  two_factor_method: z.string().nullish(),
  has_password: flag(true),
  phone_factor: z
    .looseObject({ channels: strings, masked_phone: z.string().nullish() })
    .nullish(),
  security_logs: rows(
    z.looseObject({
      id: idStr,
      action: z.string(),
      ip_address: text,
      created_at: z.string().nullish(),
    }),
  ),
});
export type SecurityOverview = z.infer<typeof SecurityOverviewSchema>;

export const SessionItemSchema = z.looseObject({
  id: idStr,
  kind: z.string(),
  device: text,
  ip_address: z.string().nullish(),
  is_current: flag(false),
  last_active: z.string().nullish(),
});
export type SessionItem = z.infer<typeof SessionItemSchema>;

export const SessionsSchema = z.looseObject({ sessions: rows(SessionItemSchema) });

const PersonRef = z.looseObject({ name: z.string().nullish() }).nullish();

export const SupportAccessSchema = z.looseObject({
  has_active_access: flag(false),
  expires_at: z.string().nullish(),
  remaining_seconds: count,
  granted_by: PersonRef,
  has_pending_request: flag(false),
  requested_by: PersonRef,
  request_reason: z.string().nullish(),
});
export type SupportAccess = z.infer<typeof SupportAccessSchema>;

export const AuditEntrySchema = z.looseObject({
  id: idStr,
  action: z.string(),
  actor: PersonRef,
  ip_address: z.string().nullish(),
  user_agent: z.string().nullish(),
  created_at: z.string().nullish(),
});
export type AuditEntry = z.infer<typeof AuditEntrySchema>;

export const SecurityCenterSchema = z.looseObject({
  counts: z
    .looseObject({
      active_sessions: count,
      team_members: count,
      api_keys: count,
      webhooks: count,
    })
    .nullish(),
  support_access: SupportAccessSchema.nullish(),
  sessions: rows(SessionItemSchema),
  recent_activity: rows(AuditEntrySchema),
  members: rows(z.looseObject({ name: text, email: text, role: text })),
});
export type SecurityCenter = z.infer<typeof SecurityCenterSchema>;

export const AuditPageSchema = z.looseObject({
  data: rows(AuditEntrySchema),
  actors: rows(z.looseObject({ id: z.number(), name: text })),
  stats: z
    .looseObject({
      total_30d: count,
      config_changes: count,
      access_events: count,
      security_alerts: count,
    })
    .nullish(),
  meta: z.looseObject({ next_cursor: z.string().nullish() }).nullish(),
});
export type AuditPage = z.infer<typeof AuditPageSchema>;

/* ---------- Team ---------- */

export const TeamOverviewSchema = z.looseObject({
  team: z.looseObject({
    id: z.number(),
    name: text,
    seat_limit: count,
    seats_used: count,
    seats_left: count,
    percent_used: count,
  }),
  members: rows(
    z.looseObject({
      user_id: z.number(),
      name: text,
      email: text,
      role: text,
      is_owner: flag(false),
      is_current_user: flag(false),
      channel_access: z.array(z.string()).nullish(),
    }),
  ),
  invitations: rows(
    z.looseObject({
      id: z.number(),
      email: text,
      role: text,
      inviter_name: z.string().nullish(),
    }),
  ),
  channel_accounts: rows(
    z.looseObject({ id: idStr, name: text, channel_type: text }),
  ),
  permissions: z
    .looseObject({
      can_manage_members: flag(false),
      can_update_team: flag(false),
      can_delete_team: flag(false),
    })
    .nullish(),
  invite_link: text,
});
export type TeamOverview = z.infer<typeof TeamOverviewSchema>;

/* ---------- Inbox ---------- */

export const TeamInboxesSchema = z.looseObject({
  inboxes: rows(
    z.looseObject({
      id: z.number(),
      name: text,
      slug: text,
      description: text,
      color: z.string().nullish().transform((v) => v ?? "sky"),
      is_active: flag(true),
      conversations_count: count,
      members: rows(z.looseObject({ id: z.number(), name: text })),
    }),
  ),
  team_members: rows(ChoiceSchema),
  stats: z.looseObject({ active_conversations: count }).nullish(),
  can_manage: flag(false),
});
export type TeamInboxes = z.infer<typeof TeamInboxesSchema>;

export const CannedResponsesSchema = z.looseObject({
  responses: rows(
    z.looseObject({
      id: z.number(),
      shortcut: text,
      title: text,
      content: text,
      category: z.string().nullish().transform((v) => v ?? "General"),
    }),
  ),
  categories: strings,
  can_manage: flag(false),
});
export type CannedResponses = z.infer<typeof CannedResponsesSchema>;

export const MacroActionSchema = z.looseObject({
  type: text,
  payload: z
    .record(z.string(), z.unknown())
    .nullish()
    .transform((v) => v ?? {}),
  description: text,
});
export type MacroAction = z.infer<typeof MacroActionSchema>;

export const MacrosSchema = z.looseObject({
  macros: rows(
    z.looseObject({
      id: z.number(),
      name: text,
      description: text,
      actions: rows(MacroActionSchema),
    }),
  ),
  team_inboxes: rows(ChoiceSchema),
  agents: rows(ChoiceSchema),
  sla_policies: rows(ChoiceSchema),
  can_manage: flag(false),
});
export type Macros = z.infer<typeof MacrosSchema>;

export const TicketSettingsSchema = z.looseObject({
  settings: z
    .looseObject({
      auto_ticket_on_escalation: flag(true),
      default_priority: z.string().nullish().transform((v) => v ?? "medium"),
      default_type: z.string().nullish().transform((v) => v ?? "customer"),
      default_team_inbox_id: z.number().nullish(),
      customer_portal_visible: flag(true),
      require_resolution_note: flag(false),
    })
    .nullish(),
  team_inboxes: rows(ChoiceSchema),
  can_manage: flag(false),
});
export type TicketSettings = z.infer<typeof TicketSettingsSchema>;

export const SlaSchema = z.looseObject({
  policies: rows(
    z.looseObject({
      id: z.number(),
      name: text,
      priority: z.string().nullish().transform((v) => v ?? "medium"),
      first_response_minutes: count,
      resolution_minutes: count,
      business_hours_only: flag(true),
      is_active: flag(true),
      instances_count: count,
    }),
  ),
  stats: z
    .looseObject({
      total_instances: count,
      breached_instances: count,
      compliance_rate: z.number().nullish().transform((v) => v ?? 100),
    })
    .nullish(),
  can_manage: flag(false),
});
export type SlaData = z.infer<typeof SlaSchema>;

/* ---------- Delivery & integrations ---------- */

export const DeliverySchema = z.looseObject({
  currency: z.string().nullish().transform((v) => v ?? "USD"),
  ai_takes_orders: flag(true),
  currencies: strings,
  zones: rows(
    z.looseObject({
      id: z.number(),
      name: text,
      fee: money,
      estimated_time: text,
      is_active: flag(true),
    }),
  ),
  can_manage: flag(false),
});
export type DeliveryData = z.infer<typeof DeliverySchema>;

export const ApiKeySchema = z.looseObject({
  id: z.number(),
  name: text,
  masked_key: text,
  last_four: text,
  last_used_at: z.string().nullish(),
});
export type ApiKeyItem = z.infer<typeof ApiKeySchema>;

export const WebhookSchema = z.looseObject({
  id: z.number(),
  name: text,
  url: text,
  events: strings,
  is_active: flag(true),
  deliveries_count: count,
});
export type WebhookItem = z.infer<typeof WebhookSchema>;

export const IntegrationsSchema = z.looseObject({
  api_keys: rows(ApiKeySchema),
  webhooks: rows(WebhookSchema),
  channels_count: count,
  supported_events: strings,
  recent_deliveries: rows(
    z.looseObject({
      id: z.number(),
      event: text,
      status: text,
      webhook_name: z.string().nullish(),
      http_status: z.number().nullish(),
      created_at: z.string().nullish(),
    }),
  ),
  summary: z
    .looseObject({
      active_keys: count,
      total_webhooks: count,
      active_webhooks: count,
      delivery_success_rate: z.number().nullish().transform((v) => v ?? 100),
      total_deliveries: count,
    })
    .nullish(),
  can_manage: flag(false),
});
export type IntegrationsData = z.infer<typeof IntegrationsSchema>;

export const CreatedApiKeySchema = z.looseObject({
  key: ApiKeySchema,
  plain_text_token: z.string(),
});

export const WebhookTestSchema = z.looseObject({
  status: text,
  http_status: z.number().nullish(),
  error_message: z.string().nullish(),
});

/* ---------- Billing ---------- */

const Usage = z
  .looseObject({ used: count, limit: count, percent: count, unlimited: flag(false) })
  .nullish();

export const BillingSchema = z.looseObject({
  team: z.looseObject({ credits_balance: count, ai_credits_used: count }).nullish(),
  plans: rows(
    z.looseObject({
      key: z.string(),
      name: text,
      monthly_price: money,
      yearly_price: z.coerce.number().nullish(),
      yearly_available: flag(false),
      is_featured: flag(false),
      ai_credit_limit: count,
      max_seats: count,
      max_contacts: count,
      max_channels: count,
      features: strings,
      apple_product_ids: z
        .looseObject({ month: z.string().nullish(), year: z.string().nullish() })
        .nullish(),
    }),
  ),
  credit_packs: rows(
    z.looseObject({
      key: z.string(),
      name: text,
      price: money,
      credits: count,
      apple_product_id: z.string().nullish(),
    }),
  ),
  currency: z.string().nullish().transform((v) => v ?? "USD"),
  current_plan: z.string().nullish().transform((v) => v ?? "starter"),
  current_interval: z.string().nullish().transform((v) => v ?? "month"),
  yearly_available: flag(false),
  subscribed: flag(false),
  access_status: z.string().nullish().transform((v) => v ?? "restricted"),
  subscription_status: z.string().nullish(),
  subscription_ends_at: z.string().nullish(),
  on_grace_period: flag(false),
  on_trial: flag(false),
  trial_ends_at: z.string().nullish(),
  payment_failed: flag(false),
  payment_method: z
    .looseObject({ type: text, brand: z.string().nullish(), last4: z.string().nullish() })
    .nullish(),
  next_invoice: z.looseObject({ date: z.string().nullish(), total: text }).nullish(),
  has_billing_account: flag(false),
  billing_provider: z.string().nullish().transform((v) => v ?? "none"),
  cancel_reasons: strings,
  invoices: rows(
    z.looseObject({
      id: idStr,
      number: z.string().nullish(),
      date: z.string().nullish(),
      total: text,
      status: text,
    }),
  ),
  can_manage_billing: flag(false),
  usage: z
    .looseObject({ ai_replies: Usage, contacts: Usage, channels: Usage, seats: Usage })
    .nullish(),
});
export type BillingData = z.infer<typeof BillingSchema>;

export const BillingActionSchema = z.looseObject({
  checkout_url: z.string().nullish(),
  billing: BillingSchema.nullish(),
});

/* ---------- Data, feedback, danger zone ---------- */

export const ExportOverviewSchema = z.looseObject({
  can_export_ai: flag(false),
  included_items: strings,
});

export const ExportFileSchema = z.looseObject({
  filename: z.string().nullish(),
  payload: z.unknown(),
});

export const FeedbackMessageSchema = z.looseObject({
  id: z.number(),
  sender_type: z.string().nullish().transform((v) => v ?? "customer"),
  sender_name: text,
  message: text,
  created_at: z.string().nullish(),
});

export const FeedbackItemSchema = z.looseObject({
  id: z.number(),
  category: text,
  rating: z.number().nullish().transform((v) => v ?? 5),
  subject: text,
  message: text,
  status: z.string().nullish().transform((v) => v ?? "new"),
  created_at: z.string().nullish(),
  messages: rows(FeedbackMessageSchema),
});
export type FeedbackItem = z.infer<typeof FeedbackItemSchema>;

export const FeedbackOverviewSchema = z.looseObject({
  submissions: rows(FeedbackItemSchema),
  stats: z
    .looseObject({ total: count, in_review: count, planned: count, completed: count })
    .nullish(),
});

export const DangerZoneSchema = z.looseObject({
  owned_teams: rows(
    z.looseObject({
      id: z.number(),
      name: text,
      members_count: z.number().nullish().transform((v) => v ?? 1),
    }),
  ),
  teams_count: count,
  requires_password: flag(true),
  user_email: text,
});
export type DangerZone = z.infer<typeof DangerZoneSchema>;
