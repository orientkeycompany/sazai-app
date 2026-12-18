import AsyncStorage from "@react-native-async-storage/async-storage";
import { dehydrate, hydrate, type Query, type QueryClient } from "@tanstack/react-query";

/**
 * Keeps a small, non-private slice of the query cache on disk so the first screen after an app
 * restart paints from the last known data while it refetches. Only workspace summaries are kept:
 * never chats, messages, contacts, notifications, tickets or anything with customer details.
 */
const STORAGE_PREFIX = "saz.query-cache.v1:";
const MAX_AGE_MS = 6 * 60 * 60_000;
const SAVE_DELAY_MS = 1500;

/** Query names (first key part, see `workspaceKey`) that are safe to keep on disk. */
export const PERSISTED_QUERY_NAMES: ReadonlySet<string> = new Set([
  "dashboard",
  "analytics",
  "products-summary",
  "campaigns-summary",
  "contacts-summary",
  "channels",
  "stores",
  "automations",
  "knowledge",
  "ai-settings",
]);

interface PersistedCache {
  savedAt: number;
  state: ReturnType<typeof dehydrate>;
}

const storageKey = (userId: number) => `${STORAGE_PREFIX}${userId}`;

export function shouldPersistQuery(query: Pick<Query, "queryKey" | "state">): boolean {
  const name = query.queryKey[0];
  return query.state.status === "success" && typeof name === "string" && PERSISTED_QUERY_NAMES.has(name);
}

function isSameLocalDay(a: number, b: number): boolean {
  return new Date(a).toDateString() === new Date(b).toDateString();
}

/**
 * Loads the saved cache for this user into the client. Entries older than six hours, or saved on an
 * earlier day (so "today" figures never show yesterday's numbers), are dropped. Newer data already in
 * memory always wins over the saved copy.
 */
export async function restoreQueryCache(client: QueryClient, userId: number, now = Date.now()): Promise<boolean> {
  try {
    const raw = await AsyncStorage.getItem(storageKey(userId));
    if (!raw) return false;
    const saved = JSON.parse(raw) as PersistedCache;
    if (!saved?.state || now - saved.savedAt > MAX_AGE_MS || !isSameLocalDay(saved.savedAt, now)) {
      await AsyncStorage.removeItem(storageKey(userId));
      return false;
    }
    hydrate(client, saved.state);
    return true;
  } catch {
    await AsyncStorage.removeItem(storageKey(userId)).catch(() => undefined);
    return false;
  }
}

export async function saveQueryCache(client: QueryClient, userId: number, now = Date.now()): Promise<void> {
  const state = dehydrate(client, { shouldDehydrateQuery: shouldPersistQuery, shouldDehydrateMutation: () => false });
  try {
    if (!state.queries.length) {
      await AsyncStorage.removeItem(storageKey(userId));
      return;
    }
    const payload: PersistedCache = { savedAt: now, state };
    await AsyncStorage.setItem(storageKey(userId), JSON.stringify(payload));
  } catch {
    // A full or failing disk only costs the warm start.
  }
}

/** Saves the allowed queries a moment after any of them changes. Returns the unsubscribe function. */
export function startQueryCachePersist(client: QueryClient, userId: number): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const unsubscribe = client.getQueryCache().subscribe((event) => {
    if (event.type !== "updated" || event.action.type !== "success" || !shouldPersistQuery(event.query)) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      void saveQueryCache(client, userId);
    }, SAVE_DELAY_MS);
  });
  return () => {
    if (timer) clearTimeout(timer);
    unsubscribe();
  };
}

/** Removes every saved cache on this device (sign-out, session expiry, account deletion). */
export async function clearPersistedQueryCache(): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const ours = keys.filter((key) => key.startsWith(STORAGE_PREFIX));
    if (ours.length) await AsyncStorage.multiRemove(ours);
  } catch {
    // Nothing more to do; the entries also expire after six hours.
  }
}
