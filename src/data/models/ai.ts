import { z } from "zod";

const text = z.string().nullish().transform((v) => v ?? "");
const maybe = z.string().nullish().transform((v) => v ?? null);
const num = z.coerce.number().nullish().transform((v) => v ?? 0);
const flag = z.boolean().nullish().transform((v) => v ?? false);

export const AI_TONES = ["match", "professional", "friendly", "playful", "formal", "casual"] as const;
export const AI_LENGTHS = ["concise", "balanced", "detailed"] as const;
export const AI_LANGUAGES = ["auto", "en", "ar", "ckb", "ckb_sorani", "es", "tr", "fr", "de", "pt-BR", "id", "zh-CN", "ja", "it"] as const;
/** Picker choices: `ckb_sorani` is a backend alias of `ckb`, accepted but not offered. */
export const AI_LANGUAGE_OPTIONS = AI_LANGUAGES.filter((l) => l !== "ckb_sorani");
export const WEEK_DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;
export type AiTone = (typeof AI_TONES)[number];
export type AiLength = (typeof AI_LENGTHS)[number];
export type AiLanguage = (typeof AI_LANGUAGES)[number];
export type WeekDay = (typeof WEEK_DAYS)[number];

const DayHoursSchema = z.looseObject({
  closed: flag,
  open: z.string().nullish().transform((v) => v ?? "09:00"),
  close: z.string().nullish().transform((v) => v ?? "17:00"),
});
export type DayHours = z.output<typeof DayHoursSchema>;

const DEFAULT_DAY: DayHours = { closed: false, open: "09:00", close: "17:00" };

/** One weekly window the AI may reply in; `end` before `start` runs past midnight. */
export const ReplyWindowSchema = z.object({ day: z.enum(WEEK_DAYS), start: z.string(), end: z.string() });
export type ReplyWindow = z.output<typeof ReplyWindowSchema>;
/** Backend cap on windows per workspace. */
export const MAX_REPLY_WINDOWS = 28;

export const AiSettingsSchema = z.looseObject({
  system_prompt: text,
  faq_context: text,
  website_url: text,
  timezone: z.string().nullish().transform((v) => v || "UTC"),
  ai_tone: z.enum(AI_TONES).catch("match"),
  ai_response_length: z.enum(AI_LENGTHS).catch("balanced"),
  ai_language_preference: z.enum(AI_LANGUAGES).catch("auto"),
  ai_schedule: z.array(ReplyWindowSchema).nullish().transform((v) => v ?? null).catch(null),
  business_hours: z
    .preprocess((v) => (Array.isArray(v) ? {} : v), z.record(z.string(), DayHoursSchema).nullish())
    .transform((v) => Object.fromEntries(WEEK_DAYS.map((d) => [d, v?.[d] ?? DEFAULT_DAY])) as Record<WeekDay, DayHours>),
  voice: z
    .looseObject({
      enabled: flag,
      voice: z.string().nullish().transform((v) => v || "Kore"),
      voices: z.array(z.string()).nullish().transform((v) => v ?? []),
      voice_available: flag,
    })
    .nullish()
    .transform((v) => v ?? { enabled: false, voice: "Kore", voices: [], voice_available: false }),
  company_name: text,
  can_manage: flag,
});
export type AiSettings = z.output<typeof AiSettingsSchema>;

export const PlaygroundSchema = z.looseObject({
  tone: z.enum(AI_TONES).catch("match"),
  length: z.enum(AI_LENGTHS).catch("balanced"),
  language: z.enum(AI_LANGUAGES).catch("auto"),
  docs_count: num,
  suggested_prompts: z.array(z.string()).nullish().transform((v) => v ?? []),
});
export type Playground = z.output<typeof PlaygroundSchema>;

export const PlaygroundRunSchema = z.looseObject({
  reply_text: text,
  retrieved_chunks: z
    .array(z.looseObject({ content: text, similarity: num, source_title: maybe }))
    .nullish()
    .transform((v) => v ?? []),
  executed_tools: z
    .array(z.looseObject({ name: text }))
    .nullish()
    .transform((v) => v ?? []),
  token_usage: z.looseObject({ total_tokens: num }).nullish(),
  latency: z.looseObject({ total_ms: num }).nullish(),
});
export type PlaygroundRun = z.output<typeof PlaygroundRunSchema>;

export const KNOWLEDGE_FILE_TYPES = ["pdf", "docx", "csv", "txt", "json"] as const;

export const KnowledgeDocSchema = z.looseObject({
  id: z.coerce.string(),
  title: text,
  source_type: text,
  source_url: maybe,
  status: text,
  chunks_count: num,
  created_at: maybe,
});
export type KnowledgeDoc = z.output<typeof KnowledgeDocSchema>;

/** How often the knowledge list re-checks while a source is still being read; false once all are settled. */
export const KNOWLEDGE_POLL_MS = 4_000;
export function knowledgePollInterval(pages: { items: Pick<KnowledgeDoc, "status">[] }[] | undefined): number | false {
  const busy = pages?.some((p) => p.items.some((d) => d.status === "pending" || d.status === "processing"));
  return busy ? KNOWLEDGE_POLL_MS : false;
}
