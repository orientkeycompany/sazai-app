import { fetchCursorPage, parseOrThrow, type CursorPage } from "@/data/api/cursor";
import { mobileEnvelope } from "@/data/api/httpClient";
import {
  NotificationExtrasSchema,
  NotificationSchema,
  type AppNotification,
  type NotificationCategory,
} from "@/data/models/notifications";

export interface NotificationFilters {
  unreadOnly?: boolean;
  category?: string | null;
}

export interface NotificationPage extends CursorPage<AppNotification> {
  unreadCount: number;
  categories: NotificationCategory[];
}

export const notificationsApi = {
  async list(filters: NotificationFilters, cursor?: string): Promise<NotificationPage> {
    const page = await fetchCursorPage("notifications", NotificationSchema, {
      filter: filters.unreadOnly ? "unread" : undefined,
      category: filters.category ?? undefined,
      per_page: 20,
      cursor,
    });
    const extras = parseOrThrow(NotificationExtrasSchema, page.extras);
    return { ...page, unreadCount: extras.unread_count, categories: extras.categories };
  },

  async markRead(id: string): Promise<void> {
    await mobileEnvelope({ method: "PATCH", path: `notifications/${encodeURIComponent(id)}/read`, authenticated: true });
  },

  async markAllRead(): Promise<void> {
    await mobileEnvelope({ method: "PATCH", path: "notifications/read", authenticated: true });
  },

  async clearAll(): Promise<void> {
    await mobileEnvelope({ method: "DELETE", path: "notifications", authenticated: true });
  },
};
