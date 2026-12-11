import { z } from "zod";

import { mobileEnvelope, type MobileRequestOptions } from "@/data/api/httpClient";
import { ServerError } from "@/data/models/auth";

export interface CursorPage<T> {
  items: T[];
  nextCursor: string | null;
  /** Top-level extras Laravel adds with `->additional()` (counts, summaries). */
  extras: Record<string, unknown>;
}

const MetaSchema = z.looseObject({ next_cursor: z.string().nullish() }).nullish();

/** Validates a Laravel cursor-paginated resource envelope. */
export function parseCursorPage<S extends z.ZodType>(
  envelope: Record<string, unknown>,
  item: S,
): CursorPage<z.output<S>> {
  const items = z.array(item).safeParse(envelope.data);
  const meta = MetaSchema.safeParse(envelope.meta);
  if (!items.success || !meta.success) throw new ServerError();
  const { data: _data, meta: _meta, links: _links, ...extras } = envelope;
  return { items: items.data, nextCursor: meta.data?.next_cursor ?? null, extras };
}

/** GETs one cursor page of `path`. */
export async function fetchCursorPage<S extends z.ZodType>(
  path: string,
  item: S,
  query: MobileRequestOptions["query"] = {},
): Promise<CursorPage<z.output<S>>> {
  const envelope = await mobileEnvelope({ method: "GET", path, query, authenticated: true });
  return parseCursorPage(envelope, item);
}

/** Runs `schema` over `value`, throwing the app's ServerError on mismatch. */
export function parseOrThrow<S extends z.ZodType>(schema: S, value: unknown): z.output<S> {
  const result = schema.safeParse(value);
  if (!result.success) throw new ServerError();
  return result.data;
}
