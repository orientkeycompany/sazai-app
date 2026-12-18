import { z } from "zod";

const text = z.string().nullish().transform((v) => v ?? "");
const idStr = z.union([z.string(), z.number()]).transform(String);
const flag = z.boolean().nullish().transform((v) => v ?? false);

export const INBOX_FOLDERS = ["all", "waiting", "mine", "unassigned", "unread", "ai", "human", "closed"] as const;
export type InboxFolder = (typeof INBOX_FOLDERS)[number];
export const CHANNEL_TYPES = ["whatsapp", "instagram", "messenger", "telegram", "webchat", "email"] as const;
export type ConversationStatus = "open" | "pending" | "closed";

const PersonRef = z.looseObject({ id: z.number(), name: text });

export const ConversationSchema = z.looseObject({
  id: idStr,
  status: z.string().nullish().transform((v) => v ?? "open"),
  is_ai_handled: flag,
  is_unread: flag,
  assigned_user_id: z.number().nullish().transform((v) => v ?? null),
  assignee: PersonRef.nullish().transform((v) => v ?? null),
  contact: z
    .looseObject({
      id: idStr,
      full_name: text,
      phone: z.string().nullish(),
      email: z.string().nullish(),
      tags: z.array(z.string()).nullish().transform((v) => v ?? []),
    })
    .nullish()
    .transform((v) => v ?? null),
  channel: z.looseObject({ id: idStr, type: text, name: text }).nullish().transform((v) => v ?? null),
  last_message: z
    .looseObject({ content: text, type: text, sender_type: text, is_internal_note: flag })
    .nullish()
    .transform((v) => v ?? null),
  last_message_at: z.string().nullish().transform((v) => v ?? null),
  tickets: z
    .array(z.looseObject({ id: z.number(), ticket_number: text, subject: text, status: text }))
    .nullish()
    .transform((v) => v ?? []),
});
export type Conversation = z.output<typeof ConversationSchema>;

export const ConversationExtrasSchema = z.looseObject({
  counts: z.record(z.string(), z.number()).nullish().transform((v) => v ?? null),
});

export const MessageSchema = z.looseObject({
  id: idStr,
  conversation_id: idStr,
  sender_type: text,
  sender_name: z.string().nullish().transform((v) => v ?? null),
  type: z.string().nullish().transform((v) => v ?? "text"),
  content: text,
  media_url: z.string().nullish().transform((v) => v ?? null),
  product_id: z.number().nullish(),
  delivery_status: z.string().nullish().transform((v) => v ?? null),
  is_internal_note: flag,
  created_at: z.string().nullish().transform((v) => v ?? null),
});
export type Message = z.output<typeof MessageSchema>;

/** Realtime `message` payload (MessagePayload::from): int ids, raw media path, markers in raw_payload. */
export const MessageEventSchema = z.looseObject({
  id: idStr,
  conversation_id: idStr,
  sender_type: text,
  type: z.string().nullish().transform((v) => v ?? "text"),
  content: text,
  media_url: z.string().nullish(),
  delivery_status: z.string().nullish(),
  raw_payload: z
    .looseObject({ is_internal_note: z.boolean().nullish(), author_name: z.string().nullish() })
    .nullish(),
  created_at: z.string().nullish(),
});

export const StatusEventSchema = z.looseObject({
  conversation_id: idStr,
  message_id: idStr,
  delivery_status: z.string().nullish(),
});

export const StateChangeSchema = z.looseObject({
  conversation_id: idStr,
  status: z.string().nullish(),
  is_ai_handled: z.boolean().nullish(),
  assigned_user_id: z.number().nullish(),
  assigned_user: PersonRef.nullish(),
});

export const TypingEventSchema = z.looseObject({
  conversation_id: idStr,
  is_typing: flag,
  agent_name: z.string().nullish(),
  visitor_name: z.string().nullish(),
  user_id: z.number().nullish(),
});

export const GifSchema = z.looseObject({ id: idStr, alt: text, preview: z.string(), url: z.string() });
export type Gif = z.output<typeof GifSchema>;

export const GifResultsSchema = z.looseObject({
  results: z.array(GifSchema).nullish().transform((v) => v ?? []),
  available: z.boolean().nullish().transform((v) => v ?? true),
});
export type GifResults = z.output<typeof GifResultsSchema>;

export const SuggestionSchema = z.looseObject({ suggestion: text });
