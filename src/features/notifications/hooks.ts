import * as PushNotifications from "expo-notifications";
import { router, type Href } from "expo-router";
import { useEffect } from "react";
import { AppState } from "react-native";
import type { InfiniteData, QueryClient } from "@tanstack/react-query";

import { registerPush } from "@/core/push/push";
import { notificationsApi, type NotificationFilters, type NotificationPage } from "@/data/api/notificationsApi";
import type { AppNotification } from "@/data/models/notifications";
import { realtimeApi } from "@/data/api/realtimeApi";
import { NotificationTargetSchema, type NotificationTarget } from "@/data/models/notifications";
import { useWorkspaceId, useWorkspaceInfinite, useWorkspaceQuery } from "@/data/query/workspaceQuery";

const PRESENCE_EVERY_MS = 60_000;

/** Tab and bell counts; short-lived so they track new chats and orders. */
export function useBadges() {
  return useWorkspaceQuery(["badges"], realtimeApi.badges, {
    staleTime: 60_000,
    refetchInterval: 2 * 60_000,
  }).data;
}

export function useNotifications(filters: NotificationFilters) {
  return useWorkspaceInfinite(
    ["notifications", { unread: Boolean(filters.unreadOnly), category: filters.category ?? null }],
    (cursor) => notificationsApi.list(filters, cursor),
    { keepPrevious: true },
  );
}

type NotificationPages = InfiniteData<NotificationPage, string | undefined>;

/**
 * Optimistically marks one notification (or all, with `id === null`) read in every cached list of the
 * workspace: stamps `read_at`, lowers the account-wide unread count shown on the chips, and drops read
 * rows from the Unread lists so tabs and rows agree at once. The refetch that follows confirms it.
 */
export function patchNotificationsRead(queryClient: QueryClient, workspaceId: number | null, id: string | null) {
  const now = new Date().toISOString();
  const caches = queryClient.getQueriesData<NotificationPages>({ queryKey: ["notifications", workspaceId ?? 0] });
  for (const [key, data] of caches) {
    if (!data) continue;
    const unreadOnly = Boolean((key[2] as { unread?: boolean } | undefined)?.unread);
    queryClient.setQueryData<NotificationPages>(key, {
      ...data,
      pages: data.pages.map((page) => ({
        ...page,
        // The row may not be loaded in this cache, so a single read lowers the count by one anyway.
        unreadCount: id === null ? 0 : Math.max(0, page.unreadCount - 1),
        items: page.items.flatMap((n) => {
          if (id !== null && n.id !== id) return [n];
          return unreadOnly ? [] : [{ ...n, read_at: n.read_at ?? now }];
        }),
      })),
    });
  }
}

/** In-app screen a notification opens, or null when there is none. */
export function notificationHref(target: NotificationTarget | null): Href | null {
  const id = target?.id && /^\d+$/.test(target.id) ? target.id : null;
  switch (target?.kind) {
    case "order":
      return (id ? `/orders/${id}` : "/(app)/(tabs)/orders") as Href;
    case "conversation":
      return (id ? `/chat/${id}` : "/(app)/(tabs)/inbox") as Href;
    case "ticket":
      return (id ? `/tickets/${id}` : "/tickets") as Href;
    case "knowledge":
      return "/knowledge" as Href;
    default:
      return null;
  }
}

/** Presence ping while the app is in front, plus one push registration per workspace. */
export function useAppPresence() {
  const workspaceId = useWorkspaceId();

  useEffect(() => {
    if (!workspaceId) return;
    void registerPush();
  }, [workspaceId]);

  useEffect(() => {
    if (!workspaceId) return;
    let timer: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      if (timer) return;
      void realtimeApi.presencePing().catch(() => undefined);
      timer = setInterval(() => void realtimeApi.presencePing().catch(() => undefined), PRESENCE_EVERY_MS);
    };
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };
    if (AppState.currentState === "active") start();
    const sub = AppState.addEventListener("change", (state) => (state === "active" ? start() : stop()));
    return () => {
      stop();
      sub.remove();
    };
  }, [workspaceId]);
}

/** Push payloads carry `target` as an object or JSON string, or flat `target_kind` / `target_id` keys (FCM). */
export function pushTarget(data: unknown): NotificationTarget | null {
  const record = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  let raw: unknown = record.target;
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (raw == null && typeof record.target_kind === "string") {
    raw = { kind: record.target_kind, id: record.target_id };
  }
  const parsed = NotificationTargetSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

const handledTaps = new Set<string>();

/** Opens the screen a tapped push points at, including the tap that launched the app. */
export function usePushTaps() {
  const workspaceId = useWorkspaceId();
  useEffect(() => {
    if (!workspaceId) return;
    const openFrom = (response: PushNotifications.NotificationResponse | null) => {
      const id = response?.notification.request.identifier;
      if (!id || handledTaps.has(id)) return;
      handledTaps.add(id);
      const href = notificationHref(pushTarget(response?.notification.request.content.data));
      if (href) router.push(href);
    };
    void PushNotifications.getLastNotificationResponseAsync().then(openFrom).catch(() => undefined);
    const sub = PushNotifications.addNotificationResponseReceivedListener(openFrom);
    return () => sub.remove();
  }, [workspaceId]);
}
