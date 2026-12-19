import { fetchCursorPage, parseOrThrow, type CursorPage } from "@/data/api/cursor";
import { mobileRequest } from "@/data/api/httpClient";
import type { UploadFile } from "@/data/api/inboxApi";
import {
  AiSettingsSchema,
  KnowledgeDocSchema,
  PlaygroundRunSchema,
  PlaygroundSchema,
  type AiLanguage,
  type AiLength,
  type AiSettings,
  type AiTone,
  type DayHours,
  type KnowledgeDoc,
  type Playground,
  type PlaygroundRun,
  type ReplyWindow,
  type WeekDay,
} from "@/data/models/ai";

const SLOW_MS = 90_000;
const settings = (data: unknown) => parseOrThrow(AiSettingsSchema, data);

export interface AiSettingsInput {
  system_prompt: string;
  faq_context: string;
  website_url: string;
  timezone: string;
  ai_tone: AiTone;
  ai_response_length: AiLength;
  ai_language_preference: AiLanguage;
  business_hours: Record<WeekDay, DayHours>;
  /** null = the AI may reply at any time. */
  ai_schedule: ReplyWindow[] | null;
}

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface PlaygroundOverrides {
  tone?: AiTone;
  length?: AiLength;
  language?: AiLanguage;
  extra_instructions?: string;
}

/** Backend accepts at most 40 prior turns. */
export const MAX_HISTORY = 40;

export const aiApi = {
  async settings(): Promise<AiSettings> {
    return settings(await mobileRequest({ method: "GET", path: "ai/settings", authenticated: true }));
  },

  async update(input: AiSettingsInput): Promise<AiSettings> {
    const body = {
      ...input,
      system_prompt: input.system_prompt.trim() || null,
      faq_context: input.faq_context.trim() || null,
      website_url: input.website_url.trim() || null,
    };
    return settings(await mobileRequest({ method: "PUT", path: "ai/settings", body, authenticated: true }));
  },

  async updateVoice(enabled: boolean, voice: string): Promise<AiSettings> {
    return settings(await mobileRequest({ method: "PUT", path: "ai/settings/voice", body: { enabled, voice }, authenticated: true }));
  },

  async syncWebsite(url: string): Promise<void> {
    await mobileRequest({
      method: "POST",
      path: "ai/settings/sync-website",
      body: { website_url: url.trim() },
      authenticated: true,
      timeoutMs: SLOW_MS,
    });
  },

  async playground(): Promise<Playground> {
    return parseOrThrow(PlaygroundSchema, await mobileRequest({ method: "GET", path: "ai/playground", authenticated: true }));
  },

  async run(message: string, history: ChatTurn[], overrides: PlaygroundOverrides): Promise<PlaygroundRun> {
    const extra = overrides.extra_instructions?.trim();
    const data = await mobileRequest({
      method: "POST",
      path: "ai/playground/run",
      body: {
        message: message.trim(),
        history: history.slice(-MAX_HISTORY),
        overrides: { ...overrides, extra_instructions: extra || undefined },
      },
      authenticated: true,
      timeoutMs: SLOW_MS,
    });
    return parseOrThrow(PlaygroundRunSchema, data);
  },
};

export type KnowledgeInput =
  | { kind: "text"; title: string; content: string }
  | { kind: "faq"; title: string; answer: string }
  | { kind: "url"; title: string; url: string }
  | { kind: "file"; title: string; file: UploadFile; sourceType: string };

export function knowledgeForm(input: KnowledgeInput): FormData | Record<string, unknown> {
  switch (input.kind) {
    case "text":
      return { title: input.title.trim(), source_type: "raw_text", content: input.content.trim() };
    case "faq":
      return { title: input.title.trim(), source_type: "faq", content: input.answer.trim(), faq_answer: input.answer.trim() };
    case "url":
      return { title: input.title.trim(), source_type: "url", source_url: input.url.trim() };
    case "file": {
      const form = new FormData();
      form.append("title", input.title.trim());
      form.append("source_type", input.sourceType);
      form.append("file", input.file as unknown as Blob);
      return form;
    }
  }
}

export interface KnowledgePage extends CursorPage<KnowledgeDoc> {
  used: number;
  limit: number | null;
  canManage: boolean;
}

export const knowledgeApi = {
  async list(cursor?: string): Promise<KnowledgePage> {
    const page = await fetchCursorPage("knowledge", KnowledgeDocSchema, { per_page: 20, cursor });
    const { used, limit, can_manage } = page.extras;
    return {
      ...page,
      used: typeof used === "number" ? used : 0,
      limit: typeof limit === "number" ? limit : null,
      canManage: can_manage === true,
    };
  },

  async create(input: KnowledgeInput): Promise<KnowledgeDoc> {
    const data = await mobileRequest({ method: "POST", path: "knowledge", body: knowledgeForm(input), authenticated: true, timeoutMs: SLOW_MS });
    return parseOrThrow(KnowledgeDocSchema, data);
  },

  async remove(id: string): Promise<void> {
    await mobileRequest({ method: "DELETE", path: `knowledge/${id}`, authenticated: true });
  },
};
