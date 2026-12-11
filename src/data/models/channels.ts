import { z } from "zod";

const text = z.string().nullish().transform((v) => v ?? "");
const maybe = z.string().nullish().transform((v) => v ?? null);
const num = z.coerce.number().nullish().transform((v) => v ?? 0);
const flag = z.boolean().nullish().transform((v) => v ?? false);

/** Stored `channel_type` values; the URL segment for `web_chat` is `webchat`. */
export const CHANNEL_TYPES = ["whatsapp", "instagram", "messenger", "telegram", "web_chat"] as const;
export type ChannelType = (typeof CHANNEL_TYPES)[number];
export type OAuthProvider = "whatsapp" | "instagram" | "messenger";

export const MenuItemSchema = z.looseObject({
  title: text,
  type: z.enum(["postback", "web_url"]).catch("postback"),
  payload: text,
  url: text,
});
export type MenuItem = z.output<typeof MenuItemSchema>;

export const ChannelSchema = z.looseObject({
  id: z.coerce.string(),
  channel_type: text,
  name: text,
  account_id: maybe,
  status: text,
  quality_rating: maybe,
  system_prompt: text,
  username: maybe,
  has_token: flag,
  persistent_menu: z.array(MenuItemSchema).nullish().transform((v) => v ?? []),
  composer_input_disabled: flag,
});
export type Channel = z.output<typeof ChannelSchema>;

export const ChannelsOverviewSchema = z.looseObject({
  channels: z.array(ChannelSchema).nullish().transform((v) => v ?? []),
  channel_limit: z.number().nullish().transform((v) => v ?? null),
  channels_used: num,
  metrics: z
    .looseObject({ total_messages: num, ai_messages: num, ai_share: num, active_count: num })
    .nullish()
    .transform((v) => v ?? { total_messages: 0, ai_messages: 0, ai_share: 0, active_count: 0 }),
  webhook_urls: z.record(z.string(), z.string()).nullish().transform((v) => v ?? {}),
  email: z
    .looseObject({ configured: flag, verified: flag, from: maybe })
    .nullish()
    .transform((v) => v ?? { configured: false, verified: false, from: null }),
  oauth: z
    .looseObject({ whatsapp: flag, instagram: flag, messenger: flag })
    .nullish()
    .transform((v) => v ?? { whatsapp: false, instagram: false, messenger: false }),
  can_manage: flag,
});
export type ChannelsOverview = z.output<typeof ChannelsOverviewSchema>;

export const TestResultSchema = z.looseObject({ success: flag, message: text });
export type TestResult = z.output<typeof TestResultSchema>;

export const WEBCHAT_THEMES = ["light", "dark", "auto"] as const;
export const WEBCHAT_MODES = ["support", "navigator"] as const;

const WebChatSettingsSchema = z.looseObject({
  logo_url: maybe,
  primary_color: z.string().nullish().transform((v) => v || "#006BFF"),
  sender_name: text,
  welcome_message: text,
  widget_mode: z.enum(WEBCHAT_MODES).catch("support"),
  widget_theme: z.enum(WEBCHAT_THEMES).catch("light"),
  popup_message: text,
  popup_delay: num,
  popup_enabled: z.boolean().nullish().transform((v) => v ?? true),
  sound_enabled: z.boolean().nullish().transform((v) => v ?? true),
  collect_customer_data: flag,
  // Edited on the web only; sent back untouched so a mobile save keeps them.
  secondary_color: z.string().nullish(),
  primary_language: z.string().nullish(),
  bot_avatar: z.string().nullish(),
  channels_enabled: z.array(z.unknown()).nullish(),
});
export type WebChatSettings = z.output<typeof WebChatSettingsSchema>;

export const WebChatSchema = z.looseObject({
  channel: ChannelSchema.nullish().transform((v) => v ?? null),
  settings: z
    .preprocess((v) => (Array.isArray(v) ? {} : v), WebChatSettingsSchema.nullish())
    .transform((v) => v ?? null),
  embed_snippet: maybe,
  can_manage: flag,
});
export type WebChat = z.output<typeof WebChatSchema>;

export const EmailChannelSchema = z.looseObject({
  settings: z
    .looseObject({
      host: text,
      port: num,
      from_address: text,
      from_name: text,
      reply_to_address: text,
      has_password: flag,
      verified_at: maybe,
      last_error: maybe,
    })
    .nullish()
    .transform((v) => v ?? null),
  ports: z.array(z.number()).nullish().transform((v) => v ?? [465, 587, 2525]),
  can_manage: flag,
});
export type EmailChannel = z.output<typeof EmailChannelSchema>;
