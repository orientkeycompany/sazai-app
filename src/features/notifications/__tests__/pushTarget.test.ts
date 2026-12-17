import { notificationHref, pushTarget } from "@/features/notifications/hooks";

jest.mock("expo-notifications", () => ({}));
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("@/data/query/workspaceQuery", () => ({}));
jest.mock("@/data/api/notificationsApi", () => ({}));
jest.mock("@/data/api/realtimeApi", () => ({}));
jest.mock("@/core/push/push", () => ({ registerPush: jest.fn() }));

describe("pushTarget", () => {
  it("reads flat FCM keys", () => {
    expect(notificationHref(pushTarget({ target_kind: "order", target_id: "42" }))).toBe("/orders/42");
    expect(notificationHref(pushTarget({ target_kind: "conversation", target_id: "7" }))).toBe("/chat/7");
  });

  it("reads a target object or JSON string", () => {
    expect(pushTarget({ target: { kind: "ticket", id: 3 } })?.id).toBe("3");
    expect(pushTarget({ target: '{"kind":"order","id":"9"}' })?.kind).toBe("order");
  });

  it("returns null for missing or invalid data", () => {
    expect(pushTarget(undefined)).toBeNull();
    expect(pushTarget({ target: "not json" })).toBeNull();
    expect(pushTarget({})).toBeNull();
  });
});
