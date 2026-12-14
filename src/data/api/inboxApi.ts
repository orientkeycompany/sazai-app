import { env } from "@/core/config/env";
import { fetchCursorPage, parseOrThrow, type CursorPage } from "@/data/api/cursor";
import { getStoredToken, mobileEnvelope, mobileRequest } from "@/data/api/httpClient";
import { ServerError } from "@/data/models/auth";
import {
  ConversationExtrasSchema,
  ConversationSchema,
  GifResultsSchema,
  MessageSchema,
  SuggestionSchema,
  type Conversation,
  type ConversationStatus,
  type GifResults,
  type InboxFolder,
  type Message,
} from "@/data/models/inbox";

export interface InboxFilters {
  folder?: InboxFolder;
  channel?: string;
  search?: string;
}

export interface ConversationPage extends CursorPage<Conversation> {
  counts: Record<string, number> | null;
}

/** A picked file for a multipart upload (React Native FormData file part). */
export interface UploadFile {
  uri: string;
  name: string;
  type: string;
}

export interface SendInput {
  body?: string;
  isInternalNote?: boolean;
  resolve?: boolean;
  media?: UploadFile;
  /** Sends the product's photo with `body` as the caption. */
  productId?: number;
}

const UPLOAD_TIMEOUT_MS = 90_000;
const base = (id: string) => `inbox/conversations/${encodeURIComponent(id)}`;
const conversation = (data: unknown) => parseOrThrow(ConversationSchema, data);

export const inboxApi = {
  async conversations(filters: InboxFilters, cursor?: string): Promise<ConversationPage> {
    const page = await fetchCursorPage("inbox/conversations", ConversationSchema, {
      folder: filters.folder && filters.folder !== "all" ? filters.folder : undefined,
      channel: filters.channel && filters.channel !== "all" ? filters.channel : undefined,
      search: filters.search?.trim() || undefined,
      per_page: 20,
      cursor,
    });
    return { ...page, counts: parseOrThrow(ConversationExtrasSchema, page.extras).counts };
  },

  async start(input: { contactId: string; channelAccountId?: string; message?: string }): Promise<Conversation> {
    return conversation(
      await mobileRequest({
        method: "POST",
        path: "inbox/conversations",
        authenticated: true,
        body: {
          contact_id: input.contactId,
          channel_account_id: input.channelAccountId ?? null,
          initial_message: input.message?.trim() || null,
        },
      }),
    );
  },

  async show(id: string): Promise<Conversation> {
    return conversation(await mobileRequest({ method: "GET", path: base(id), authenticated: true }));
  },

  messages(id: string, cursor?: string): Promise<CursorPage<Message>> {
    return fetchCursorPage(`${base(id)}/messages`, MessageSchema, { per_page: 30, cursor });
  },

  async send(id: string, input: SendInput): Promise<Message> {
    let body: Record<string, unknown> | FormData;
    if (input.media) {
      const form = new FormData();
      if (input.body?.trim()) form.append("body", input.body.trim());
      if (input.isInternalNote) form.append("is_internal_note", "1");
      if (input.resolve) form.append("resolve", "1");
      // React Native FormData takes a {uri, name, type} file part.
      form.append("media", input.media as unknown as Blob);
      body = form;
    } else {
      body = {
        body: input.body?.trim() ?? "",
        product_id: input.productId,
        is_internal_note: Boolean(input.isInternalNote),
        resolve: Boolean(input.resolve),
      };
    }
    const data = await mobileRequest({
      method: "POST",
      path: `${base(id)}/messages`,
      authenticated: true,
      body,
      timeoutMs: input.media ? UPLOAD_TIMEOUT_MS : undefined,
    });
    return parseOrThrow(MessageSchema, data);
  },

  async toggleAi(id: string): Promise<Conversation> {
    return conversation(await mobileRequest({ method: "PATCH", path: `${base(id)}/toggle-ai`, authenticated: true }));
  },

  async setStatus(id: string, status: ConversationStatus): Promise<Conversation> {
    return conversation(
      await mobileRequest({ method: "PATCH", path: `${base(id)}/status`, authenticated: true, body: { status } }),
    );
  },

  async assign(id: string, userId: number | null): Promise<Conversation> {
    return conversation(
      await mobileRequest({ method: "PATCH", path: `${base(id)}/assign`, authenticated: true, body: { user_id: userId } }),
    );
  },

  async suggestReply(id: string, input: { tone?: string; instruction?: string; draft?: string }): Promise<string> {
    const data = await mobileRequest({
      method: "POST",
      path: `${base(id)}/suggest-reply`,
      authenticated: true,
      body: { tone: input.tone, instruction: input.instruction || undefined, draft: input.draft || undefined },
      timeoutMs: 45_000,
    });
    return parseOrThrow(SuggestionSchema, data).suggestion;
  },

  async runMacro(id: string, macroId: number): Promise<void> {
    await mobileEnvelope({ method: "POST", path: `${base(id)}/macros/${macroId}`, authenticated: true });
  },

  async markRead(id: string): Promise<void> {
    await mobileEnvelope({ method: "POST", path: `${base(id)}/mark-read`, authenticated: true });
  },

  async typing(id: string, isTyping: boolean): Promise<void> {
    await mobileEnvelope({ method: "POST", path: `${base(id)}/typing`, authenticated: true, body: { is_typing: isTyping } });
  },

  /** GIF search; an unconfigured server (503) means the picker is unavailable, not an error. */
  async gifs(query: string): Promise<GifResults> {
    try {
      const data = await mobileRequest({
        method: "GET",
        path: "inbox/gifs",
        authenticated: true,
        query: { q: query.trim() || undefined },
      });
      return parseOrThrow(GifResultsSchema, data);
    } catch (error) {
      if (error instanceof ServerError && error.statusCode === 503) return { results: [], available: false };
      throw error;
    }
  },

  /** Image source for message media: API-hosted files need the bearer token, other hosts must never get it. */
  async mediaSource(url: string): Promise<{ uri: string; headers?: Record<string, string> }> {
    // Exact host match: a prefix check would also match "api.host.evil.com" or "api.host@evil.com".
    const base = env.apiBaseUrl.replace(/\/+$/, "");
    if (url !== base && !url.startsWith(`${base}/`)) return { uri: url };
    const token = await getStoredToken();
    return token ? { uri: url, headers: { Authorization: `Bearer ${token}` } } : { uri: url };
  },
};

/** Media URL for a realtime payload: stored paths stream through the authenticated media route. */
export function messageMediaUrl(id: string, raw: string | null | undefined): string | null {
  if (!raw) return null;
  return /^https?:\/\//.test(raw) ? raw : `${env.apiBaseUrl}/api/mobile/v1/inbox/media/${id}`;
}
