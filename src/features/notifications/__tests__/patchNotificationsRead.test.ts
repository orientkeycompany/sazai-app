import { QueryClient } from "@tanstack/react-query";

import type { NotificationPage } from "@/data/api/notificationsApi";
import type { AppNotification } from "@/data/models/notifications";
import { patchNotificationsRead } from "@/features/notifications/hooks";

jest.mock("expo-notifications", () => ({}));
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("@/data/query/workspaceQuery", () => ({}));
jest.mock("@/data/api/notificationsApi", () => ({}));
jest.mock("@/data/api/realtimeApi", () => ({}));
jest.mock("@/core/push/push", () => ({ registerPush: jest.fn() }));

const note = (id: string, read: boolean): AppNotification => ({
  id,
  type: "order",
  title: `Notification ${id}`,
  category: { key: "orders", label: "Orders", icon: "", tone: "" },
  target: null,
  read_at: read ? "2026-12-01T00:00:00Z" : null,
  created_at: "2026-12-01T00:00:00Z",
});

const page = (items: AppNotification[], unreadCount: number): NotificationPage => ({
  items,
  nextCursor: null,
  extras: {},
  unreadCount,
  categories: [{ key: "orders", label: "Orders", count: items.length }],
});

const data = (p: NotificationPage) => ({ pages: [p], pageParams: [undefined] });

describe("patchNotificationsRead", () => {
  const all = ["notifications", 7, { unread: false, category: null }];
  const unread = ["notifications", 7, { unread: true, category: null }];

  function seed() {
    // No garbage-collection timer, so Jest exits cleanly.
    const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
    client.setQueryData(all, data(page([note("a", false), note("b", false), note("c", true)], 2)));
    client.setQueryData(unread, data(page([note("a", false), note("b", false)], 2)));
    return client;
  }

  const first = (client: QueryClient, key: unknown[]) =>
    client.getQueryData<{ pages: NotificationPage[] }>(key)!.pages[0]!;

  it("marks one row read, lowers the unread count and drops it from the Unread list", () => {
    const client = seed();
    patchNotificationsRead(client, 7, "a");

    const allPage = first(client, all);
    expect(allPage.items.find((n) => n.id === "a")?.read_at).not.toBeNull();
    expect(allPage.items.find((n) => n.id === "b")?.read_at).toBeNull();
    expect(allPage.unreadCount).toBe(1);

    const unreadPage = first(client, unread);
    expect(unreadPage.items.map((n) => n.id)).toEqual(["b"]);
    expect(unreadPage.unreadCount).toBe(1);
  });

  it("marks everything read and empties the Unread list", () => {
    const client = seed();
    patchNotificationsRead(client, 7, null);

    const allPage = first(client, all);
    expect(allPage.items.every((n) => n.read_at != null)).toBe(true);
    expect(allPage.unreadCount).toBe(0);
    expect(first(client, unread).items).toEqual([]);
  });

  it("never lets the unread count go below zero and ignores other workspaces", () => {
    const client = seed();
    const other = ["notifications", 9, { unread: false, category: null }];
    client.setQueryData(other, data(page([note("z", false)], 1)));

    patchNotificationsRead(client, 7, "a");
    patchNotificationsRead(client, 7, "b");
    patchNotificationsRead(client, 7, "b");

    expect(first(client, all).unreadCount).toBe(0);
    expect(first(client, other).items[0]?.read_at).toBeNull();
    expect(first(client, other).unreadCount).toBe(1);
  });
});
