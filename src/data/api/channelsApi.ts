import { parseOrThrow } from "@/data/api/cursor";
import { mobileEnvelope, mobileRequest } from "@/data/api/httpClient";
import type { UploadFile } from "@/data/api/inboxApi";
import { safeOAuthUrl } from "@/data/api/storesApi";
import {
  ChannelSchema,
  ChannelsOverviewSchema,
  EmailChannelSchema,
  TestResultSchema,
  WebChatSchema,
  type Channel,
  type ChannelsOverview,
  type ChannelType,
  type EmailChannel,
  type MenuItem,
  type OAuthProvider,
  type TestResult,
  type WebChat,
} from "@/data/models/channels";

const SLOW_MS = 45_000;
const channel = (data: unknown) => parseOrThrow(ChannelSchema, data);
const test = (data: unknown) => parseOrThrow(TestResultSchema, data);

/** URL segment for a stored channel type. */
export const channelSegment = (type: ChannelType) => (type === "web_chat" ? "webchat" : type);

export interface WhatsAppInput {
  name: string;
  phone_number_id: string;
  waba_id: string;
  access_token: string;
  app_secret: string;
  verify_token: string;
}

export interface WebChatInput {
  display_name: string;
  primary_color: string;
  sender_name: string;
  welcome_message: string;
  widget_mode: string;
  widget_theme: string;
  popup_message: string;
  popup_delay: number;
  popup_enabled: boolean;
  sound_enabled: boolean;
  collect_customer_data: boolean;
  secondary_color?: string | null;
  primary_language?: string | null;
  bot_avatar?: string | null;
  channels_enabled?: unknown[] | null;
  logo?: UploadFile;
  removeLogo?: boolean;
}

export interface EmailInput {
  host: string;
  port: number;
  username: string;
  password: string;
  from_address: string;
  from_name: string;
  reply_to_address: string;
}

/** Drops blank strings so optional secrets keep their stored value. */
function filled<T extends object>(input: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(input).map(([k, v]) => [k, typeof v === "string" ? v.trim() : v]).filter(([, v]) => v !== ""),
  ) as Partial<T>;
}

/** Multipart only when a logo is attached; booleans as "1"/"0" there. */
export function webChatBody(input: WebChatInput): FormData | Record<string, unknown> {
  const { logo, removeLogo, ...rest } = input;
  if (!logo) return { ...rest, remove_logo: removeLogo ? "1" : undefined };
  const form = new FormData();
  for (const [k, v] of Object.entries(rest)) {
    if (v === undefined || v === null) continue;
    if (Array.isArray(v)) v.forEach((item) => form.append(`${k}[]`, String(item)));
    else form.append(k, typeof v === "boolean" ? (v ? "1" : "0") : String(v));
  }
  form.append("logo", logo as unknown as Blob);
  return form;
}

export const channelsApi = {
  async overview(): Promise<ChannelsOverview> {
    return parseOrThrow(ChannelsOverviewSchema, await mobileRequest({ method: "GET", path: "channels", authenticated: true }));
  },

  async oauthUrl(provider: OAuthProvider): Promise<string> {
    const data = await mobileRequest({ method: "POST", path: `channels/${provider}/oauth-url`, authenticated: true });
    return safeOAuthUrl(data.url);
  },

  /** Returns the channel plus Meta's verification warning, if any. */
  async connectWhatsApp(input: WhatsAppInput): Promise<{ channel: Channel; warning: string | null }> {
    const envelope = await mobileEnvelope({ method: "POST", path: "channels/whatsapp", body: filled(input), authenticated: true, timeoutMs: SLOW_MS });
    return { channel: channel(envelope.data), warning: typeof envelope.warning === "string" ? envelope.warning : null };
  },

  async updateWhatsApp(id: string, input: Omit<WhatsAppInput, "phone_number_id">): Promise<Channel> {
    return channel(await mobileRequest({ method: "PUT", path: `channels/whatsapp/${id}`, body: filled(input), authenticated: true }));
  },

  async test(type: "whatsapp" | "instagram" | "messenger", id: string): Promise<TestResult> {
    return test(await mobileRequest({ method: "POST", path: `channels/${type}/${id}/test`, authenticated: true, timeoutMs: SLOW_MS }));
  },

  async messengerMenu(items: MenuItem[], composerDisabled: boolean): Promise<void> {
    await mobileRequest({
      method: "POST",
      path: "channels/messenger/menu",
      body: { items, composer_input_disabled: composerDisabled },
      authenticated: true,
      timeoutMs: SLOW_MS,
    });
  },

  async connectTelegram(token: string): Promise<Channel> {
    return channel(
      await mobileRequest({ method: "POST", path: "channels/telegram", body: { bot_token: token.trim() }, authenticated: true, timeoutMs: SLOW_MS }),
    );
  },

  async webChat(): Promise<WebChat> {
    return parseOrThrow(WebChatSchema, await mobileRequest({ method: "GET", path: "channels/webchat", authenticated: true }));
  },

  async saveWebChat(input: WebChatInput): Promise<WebChat> {
    const data = await mobileRequest({ method: "POST", path: "channels/webchat", body: webChatBody(input), authenticated: true, timeoutMs: SLOW_MS });
    return parseOrThrow(WebChatSchema, data);
  },

  async email(): Promise<EmailChannel> {
    return parseOrThrow(EmailChannelSchema, await mobileRequest({ method: "GET", path: "channels/email", authenticated: true }));
  },

  async saveEmail(input: EmailInput): Promise<EmailChannel> {
    const data = await mobileRequest({ method: "PUT", path: "channels/email", body: filled(input), authenticated: true, timeoutMs: SLOW_MS });
    return parseOrThrow(EmailChannelSchema, data);
  },

  async testEmail(): Promise<TestResult> {
    return test(await mobileRequest({ method: "POST", path: "channels/email/test", authenticated: true, timeoutMs: SLOW_MS }));
  },

  async removeEmail(): Promise<void> {
    await mobileRequest({ method: "DELETE", path: "channels/email", authenticated: true });
  },

  async promptOverride(id: string, prompt: string): Promise<Channel> {
    return channel(
      await mobileRequest({ method: "PUT", path: `channels/${id}/prompt-override`, body: { system_prompt: prompt.trim() || null }, authenticated: true }),
    );
  },

  async disconnect(type: ChannelType, id: string): Promise<void> {
    await mobileRequest({ method: "DELETE", path: `channels/${channelSegment(type)}/${id}`, authenticated: true });
  },
};
