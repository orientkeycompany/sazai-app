import { fetchCursorPage, parseOrThrow, type CursorPage } from "@/data/api/cursor";
import { mobileRequest } from "@/data/api/httpClient";
import {
  ContactDetailSchema,
  ContactSchema,
  OrderSchema,
  type Contact,
  type ContactDetail,
  type Order,
} from "@/data/models/crm";

export const contactsApi = {
  list(search: string, cursor?: string): Promise<CursorPage<Contact>> {
    return fetchCursorPage("contacts", ContactSchema, { search: search.trim() || undefined, per_page: 20, cursor });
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

export const ordersApi = {
  list(filters: { status?: string; search?: string }, cursor?: string): Promise<CursorPage<Order>> {
    return fetchCursorPage("orders", OrderSchema, {
      status: filters.status && filters.status !== "all" ? filters.status : undefined,
      search: filters.search?.trim() || undefined,
      per_page: 20,
      cursor,
    });
  },
};
