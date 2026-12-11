import { fetchCursorPage, parseOrThrow, type CursorPage } from "@/data/api/cursor";
import { mobileRequest } from "@/data/api/httpClient";
import { OrderSummarySchema, type OrderStatus, type OrderSummary } from "@/data/models/commerce";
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
