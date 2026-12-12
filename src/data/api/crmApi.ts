import { fetchCursorPage, parseOrThrow, type CursorPage } from "@/data/api/cursor";
import { mobileRequest } from "@/data/api/httpClient";
import type { UploadFile } from "@/data/api/inboxApi";
import { OrderSummarySchema, type OrderStatus, type OrderSummary } from "@/data/models/commerce";
import {
  CampaignDetailSchema,
  CampaignOptionsSchema,
  CampaignSchema,
  CampaignSummarySchema,
  CommentAccountSchema,
  CommentAccountsSchema,
  ContactDetailSchema,
  ContactSchema,
  ContactSummarySchema,
  OrderSchema,
  PostsPageSchema,
  SocialPostSchema,
  TemplateSchema,
  TicketDetailSchema,
  TicketSchema,
  TicketsPageSchema,
  type Campaign,
  type CampaignDetail,
  type CampaignOptions,
  type CampaignSegment,
  type CampaignStatusFilter,
  type CampaignSummary,
  type CommentAccount,
  type CommentAccounts,
  type CommentSettings,
  type Contact,
  type ContactDetail,
  type ContactSummary,
  type ContactTab,
  type Order,
  type PostAutomation,
  type SocialPost,
  type Template,
  type Ticket,
  type TicketDetail,
} from "@/data/models/crm";

export const contactsApi = {
  list(search: string, cursor?: string, tab: ContactTab = "all"): Promise<CursorPage<Contact>> {
    return fetchCursorPage("contacts", ContactSchema, {
      search: search.trim() || undefined,
      tab: tab === "all" ? undefined : tab,
      per_page: 20,
      cursor,
    });
  },

  async summary(): Promise<ContactSummary> {
    return parseOrThrow(ContactSummarySchema, await mobileRequest({ method: "GET", path: "contacts/summary", authenticated: true }));
  },

  async save(id: string | null, input: ContactInput): Promise<Contact> {
    return parseOrThrow(
      ContactSchema,
      await mobileRequest({
        method: id ? "PUT" : "POST",
        path: id ? `contacts/${encodeURIComponent(id)}` : "contacts",
        body: contactBody(input),
        authenticated: true,
      }),
    );
  },

  async remove(id: string): Promise<void> {
    await mobileRequest({ method: "DELETE", path: `contacts/${encodeURIComponent(id)}`, authenticated: true });
  },

  async importCsv(file: UploadFile): Promise<ContactImportResult> {
    const form = new FormData();
    form.append("csv_file", file as unknown as Blob);
    const data = await mobileRequest({ method: "POST", path: "contacts/import", body: form, authenticated: true, timeoutMs: 90_000 });
    const n = (v: unknown) => (typeof v === "number" ? v : Number(v) || 0);
    return {
      imported: n(data.imported),
      updated: n(data.updated),
      skipped: n(data.skipped),
      errors: Array.isArray(data.errors) ? data.errors.filter((e): e is string => typeof e === "string") : [],
    };
  },

  async show(id: string): Promise<ContactDetail> {
    return parseOrThrow(
      ContactDetailSchema,
      await mobileRequest({ method: "GET", path: `contacts/${encodeURIComponent(id)}`, authenticated: true }),
    );
  },

  async toggleOptOut(id: string): Promise<Contact> {
    return parseOrThrow(
      ContactSchema,
      await mobileRequest({ method: "POST", path: `contacts/${encodeURIComponent(id)}/opt-out`, authenticated: true }),
    );
  },
};

export interface ContactImportResult {
  imported: number;
  updated: number;
  skipped: number;
  errors: string[];
}

export interface TicketInput {
  contact_id: string;
  subject: string;
  description: string;
  priority: string;
  category: string;
  assigned_user_id: number | null;
}

export interface ContactInput {
  full_name: string;
  phone: string;
  email: string;
  company: string;
  notes: string;
  tags: string;
}

/** Trims fields, sends blanks as null and splits comma-separated tags. */
export function contactBody(input: ContactInput): Record<string, unknown> {
  const opt = (v: string) => v.trim() || null;
  return {
    full_name: opt(input.full_name),
    phone: input.phone.trim(),
    email: opt(input.email),
    company: opt(input.company),
    notes: opt(input.notes),
    tags: [...new Set(input.tags.split(",").map((t) => t.trim()).filter(Boolean))].slice(0, 20),
  };
}

/** Comment-rule body; the backend stores "fixed" DMs under its own mode name. */
export function commentBody(settings: CommentSettings): Record<string, unknown> {
  const list = (v: string[]) => v.map((x) => x.trim()).filter(Boolean);
  return {
    enabled: settings.enabled,
    keywords: list(settings.keywords).slice(0, 30),
    public_replies: list(settings.public_replies).slice(0, 10),
    dm_mode: settings.dm_mode,
    dm_message: settings.dm_mode === "fixed" ? settings.dm_message.trim() : null,
  };
}

export interface PostPage extends CursorPage<SocialPost> {
  canManage: boolean;
}

export const postsApi = {
  async list(filters: { search?: string; automation?: PostAutomation | "all" }, cursor?: string): Promise<PostPage> {
    const page = parseOrThrow(
      PostsPageSchema,
      await mobileRequest({
        method: "GET",
        path: "posts",
        query: {
          search: filters.search?.trim() || undefined,
          automation: filters.automation && filters.automation !== "all" ? filters.automation : undefined,
          per_page: 24,
          cursor,
        },
        authenticated: true,
      }),
    );
    return { items: page.posts, nextCursor: page.next_cursor, extras: {}, canManage: page.can_manage };
  },

  async sync(): Promise<{ synced: number; failed: number }> {
    const data = await mobileRequest({ method: "POST", path: "posts/sync", authenticated: true });
    return { synced: Number(data.synced ?? 0), failed: Number(data.failed ?? 0) };
  },

  async update(id: string, automation: PostAutomation, settings: CommentSettings): Promise<SocialPost> {
    const { enabled: _enabled, ...rules } = commentBody(settings);
    return parseOrThrow(
      SocialPostSchema,
      await mobileRequest({ method: "PUT", path: `posts/${encodeURIComponent(id)}`, body: { automation, ...rules }, authenticated: true }),
    );
  },

  async accounts(): Promise<CommentAccounts> {
    return parseOrThrow(CommentAccountsSchema, await mobileRequest({ method: "GET", path: "channels/comments", authenticated: true }));
  },

  async updateAccount(id: string, settings: CommentSettings): Promise<CommentAccount> {
    return parseOrThrow(
      CommentAccountSchema,
      await mobileRequest({ method: "PUT", path: `channels/comments/${encodeURIComponent(id)}`, body: commentBody(settings), authenticated: true }),
    );
  },
};

export interface CampaignInput {
  name: string;
  message_template_id: number;
  segment: CampaignSegment;
  only_no_reply: boolean;
  tags: string[];
}

export const campaignsApi = {
  list(filters: { status: CampaignStatusFilter; search: string }, cursor?: string): Promise<CursorPage<Campaign>> {
    return fetchCursorPage("campaigns", CampaignSchema, {
      status: filters.status === "all" ? undefined : filters.status,
      search: filters.search.trim() || undefined,
      per_page: 20,
      cursor,
    });
  },

  async summary(): Promise<CampaignSummary> {
    return parseOrThrow(CampaignSummarySchema, await mobileRequest({ method: "GET", path: "campaigns/summary", authenticated: true }));
  },

  async options(): Promise<CampaignOptions> {
    return parseOrThrow(CampaignOptionsSchema, await mobileRequest({ method: "GET", path: "campaigns/options", authenticated: true }));
  },

  async show(id: number): Promise<CampaignDetail> {
    return parseOrThrow(CampaignDetailSchema, await mobileRequest({ method: "GET", path: `campaigns/${id}`, authenticated: true }));
  },

  async create(input: CampaignInput): Promise<Campaign> {
    return parseOrThrow(
      CampaignSchema,
      await mobileRequest({
        method: "POST",
        path: "campaigns",
        body: { ...input, name: input.name.trim(), tags: input.tags.length ? input.tags : null },
        authenticated: true,
      }),
    );
  },

  async cancel(id: number): Promise<Campaign> {
    return parseOrThrow(CampaignSchema, await mobileRequest({ method: "POST", path: `campaigns/${id}/cancel`, authenticated: true }));
  },
};

export const templatesApi = {
  list(cursor?: string): Promise<CursorPage<Template>> {
    return fetchCursorPage("templates", TemplateSchema, { per_page: 30, cursor });
  },

  async create(input: { name: string; language: string; body: string; category: string }): Promise<Template> {
    return parseOrThrow(
      TemplateSchema,
      await mobileRequest({
        method: "POST",
        path: "templates",
        // Meta template names are lowercase snake_case.
        body: { ...input, name: input.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, ""), body: input.body.trim() },
        authenticated: true,
      }),
    );
  },

  async submit(id: number): Promise<Template> {
    return parseOrThrow(TemplateSchema, await mobileRequest({ method: "POST", path: `templates/${id}/submit`, authenticated: true }));
  },

  async sync(): Promise<number> {
    const data = await mobileRequest({ method: "POST", path: "templates/sync", authenticated: true });
    return Number(data.synced ?? 0);
  },
};

export interface TicketPage extends CursorPage<Ticket> {
  canManage: boolean;
  assignees: { id: number; name: string }[];
  stats: { active: number; escalated: number; sla_breached: number; unassigned: number } | null;
}

export const ticketsApi = {
  async list(filters: { status: string; priority: string; search: string }, cursor?: string): Promise<TicketPage> {
    const page = parseOrThrow(
      TicketsPageSchema,
      await mobileRequest({
        method: "GET",
        path: "tickets",
        query: {
          status: filters.status === "all" ? undefined : filters.status,
          priority: filters.priority === "all" ? undefined : filters.priority,
          search: filters.search.trim() || undefined,
          cursor,
        },
        authenticated: true,
      }),
    );
    return { items: page.tickets, nextCursor: page.next_cursor, extras: {}, canManage: page.can_manage, stats: page.stats, assignees: page.assignees };
  },

  async show(id: number): Promise<TicketDetail> {
    return parseOrThrow(TicketDetailSchema, await mobileRequest({ method: "GET", path: `tickets/${id}`, authenticated: true }));
  },

  async update(id: number, patch: { status?: string; priority?: string; category?: string; assigned_user_id?: number | null }): Promise<Ticket> {
    return parseOrThrow(TicketSchema, await mobileRequest({ method: "PUT", path: `tickets/${id}`, body: patch, authenticated: true }));
  },

  async create(input: TicketInput): Promise<Ticket> {
    return parseOrThrow(
      TicketSchema,
      await mobileRequest({
        method: "POST",
        path: "tickets",
        body: {
          contact_id: input.contact_id,
          subject: input.subject.trim(),
          description: input.description.trim() || null,
          priority: input.priority,
          category: input.category,
          assigned_user_id: input.assigned_user_id,
        },
        authenticated: true,
      }),
    );
  },

  async addNote(id: number, note: string): Promise<void> {
    await mobileRequest({ method: "POST", path: `tickets/${id}/notes`, body: { note: note.trim() }, authenticated: true });
  },
};

export interface OrderPage extends CursorPage<Order> {
  /** Only the first (uncursored) page carries it. */
  summary: OrderSummary | null;
}

const orderPath = (id: number | string) => `orders/${encodeURIComponent(String(id))}`;

export const ordersApi = {
  async list(filters: { status?: string; search?: string }, cursor?: string): Promise<OrderPage> {
    const page = await fetchCursorPage("orders", OrderSchema, {
      status: filters.status && filters.status !== "all" ? filters.status : undefined,
      search: filters.search?.trim() || undefined,
      per_page: 20,
      cursor,
    });
    const summary = page.extras.summary === undefined ? null : parseOrThrow(OrderSummarySchema, page.extras.summary);
    return { ...page, summary };
  },

  async show(id: number | string): Promise<Order> {
    return parseOrThrow(OrderSchema, await mobileRequest({ method: "GET", path: orderPath(id), authenticated: true }));
  },

  async updateStatus(id: number | string, status: OrderStatus): Promise<Order> {
    return parseOrThrow(
      OrderSchema,
      await mobileRequest({ method: "PATCH", path: `${orderPath(id)}/status`, body: { status }, authenticated: true }),
    );
  },
};
