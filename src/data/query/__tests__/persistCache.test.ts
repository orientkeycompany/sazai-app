jest.mock(
  "@react-native-async-storage/async-storage",
  () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

import AsyncStorage from "@react-native-async-storage/async-storage";
import { QueryClient } from "@tanstack/react-query";

import {
  clearPersistedQueryCache,
  restoreQueryCache,
  saveQueryCache,
  shouldPersistQuery,
} from "../persistCache";

const USER = 7;
const KEY = `saz.query-cache.v1:${USER}`;
// No garbage-collection timers, so Jest exits as soon as the tests finish.
const makeClient = () => new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });

function seededClient() {
  const client = makeClient();
  client.setQueryData(["dashboard", 1], { sales: 627 });
  client.setQueryData(["analytics", 1, "7d"], { kpis: [1, 2] });
  client.setQueryData(["messages", 1, 42], [{ body: "private customer text" }]);
  client.setQueryData(["notifications", 1, "all"], { pages: [] });
  client.setQueryData(["contact", 1, 9], { phone: "+964" });
  return client;
}

describe("persistCache", () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it("only keeps successful queries on the allow list", () => {
    const client = seededClient();
    const kept = client
      .getQueryCache()
      .getAll()
      .filter(shouldPersistQuery)
      .map((q) => q.queryKey[0]);
    expect(kept.sort()).toEqual(["analytics", "dashboard"]);
  });

  it("never writes chats, contacts or notifications to disk", async () => {
    await saveQueryCache(seededClient(), USER);
    const raw = (await AsyncStorage.getItem(KEY)) ?? "";
    expect(raw).toContain("627");
    expect(raw).not.toContain("private customer text");
    expect(raw).not.toContain("+964");
    expect(raw).not.toContain("notifications");
  });

  it("restores saved data into a fresh client for the same user", async () => {
    const now = new Date(2026, 11, 17, 12, 0).getTime();
    await saveQueryCache(seededClient(), USER, now);
    const fresh = makeClient();
    expect(await restoreQueryCache(fresh, USER, now + 60_000)).toBe(true);
    expect(fresh.getQueryData(["dashboard", 1])).toEqual({ sales: 627 });
    expect(fresh.getQueryData(["messages", 1, 42])).toBeUndefined();
  });

  it("does not restore another user's cache", async () => {
    await saveQueryCache(seededClient(), USER);
    const fresh = makeClient();
    expect(await restoreQueryCache(fresh, USER + 1)).toBe(false);
    expect(fresh.getQueryData(["dashboard", 1])).toBeUndefined();
  });

  it("drops a cache older than six hours", async () => {
    const savedAt = new Date(2026, 11, 17, 8, 0).getTime();
    await saveQueryCache(seededClient(), USER, savedAt);
    const fresh = makeClient();
    expect(await restoreQueryCache(fresh, USER, savedAt + 7 * 60 * 60_000)).toBe(false);
    expect(await AsyncStorage.getItem(KEY)).toBeNull();
  });

  it("drops a cache saved on an earlier day so today's figures are never yesterday's", async () => {
    const savedAt = new Date(2026, 11, 16, 23, 30).getTime();
    await saveQueryCache(seededClient(), USER, savedAt);
    const fresh = makeClient();
    expect(await restoreQueryCache(fresh, USER, savedAt + 60 * 60_000)).toBe(false);
  });

  it("keeps newer in-memory data over the saved copy", async () => {
    const now = new Date(2026, 11, 17, 12, 0).getTime();
    await saveQueryCache(seededClient(), USER, now - 60_000);
    const fresh = makeClient();
    fresh.setQueryData(["dashboard", 1], { sales: 700 });
    await restoreQueryCache(fresh, USER, now);
    expect(fresh.getQueryData(["dashboard", 1])).toEqual({ sales: 700 });
  });

  it("clears every saved cache on sign-out", async () => {
    await saveQueryCache(seededClient(), USER);
    await saveQueryCache(seededClient(), USER + 1);
    await AsyncStorage.setItem("saz.mobile.locale", "ckb");
    await clearPersistedQueryCache();
    expect(await AsyncStorage.getItem(KEY)).toBeNull();
    expect(await AsyncStorage.getItem(`saz.query-cache.v1:${USER + 1}`)).toBeNull();
    expect(await AsyncStorage.getItem("saz.mobile.locale")).toBe("ckb");
  });
});
