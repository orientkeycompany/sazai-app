import { upsertMessage } from "@/data/realtime/inboxRealtime";
import type { Message } from "@/data/models/inbox";

jest.mock(
  "@react-native-async-storage/async-storage",
  () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
jest.mock("expo-constants", () => ({ __esModule: true, default: { expoConfig: { hostUri: "10.0.0.2:8081" } } }));
jest.mock("expo-secure-store", () => ({ getItemAsync: async () => null, setItemAsync: async () => {}, deleteItemAsync: async () => {} }));

const msg = (id: string, content = "hi"): Message => ({
  id,
  conversation_id: "42",
  sender_type: "contact",
  sender_name: null,
  type: "text",
  content,
  media_url: null,
  delivery_status: null,
  is_internal_note: false,
  created_at: null,
});

const pages = (...ids: string[][]) => ({
  pageParams: [undefined],
  pages: ids.map((group) => ({ items: group.map((id) => msg(id)), nextCursor: null, extras: {} })),
});

describe("upsertMessage", () => {
  it("prepends a new message to the newest page", () => {
    const next = upsertMessage(pages(["2", "1"], ["0"]), msg("3"));
    expect(next?.pages[0].items.map((m) => m.id)).toEqual(["3", "2", "1"]);
    expect(next?.pages[1].items.map((m) => m.id)).toEqual(["0"]);
  });

  it("updates an echoed message in place instead of duplicating it", () => {
    const next = upsertMessage(pages(["2", "1"]), msg("2", "edited"));
    expect(next?.pages[0].items).toHaveLength(2);
    expect(next?.pages[0].items[0].content).toBe("edited");
  });

  it("leaves an unloaded chat alone", () => {
    expect(upsertMessage(undefined, msg("1"))).toBeUndefined();
  });
});
