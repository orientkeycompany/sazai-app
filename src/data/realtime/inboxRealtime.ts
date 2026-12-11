import { useQueryClient, type InfiniteData, type QueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { AppState } from "react-native";

import { env } from "@/core/config/env";
import type { CursorPage } from "@/data/api/cursor";
import { messageMediaUrl, type ConversationPage } from "@/data/api/inboxApi";
import { realtimeApi } from "@/data/api/realtimeApi";
import { NetworkError } from "@/data/models/auth";
import {
  MessageEventSchema,
  StateChangeSchema,
  StatusEventSchema,
  TypingEventSchema,
  type Conversation,
  type Message,
} from "@/data/models/inbox";
import { useWorkspaceId } from "@/data/query/workspaceQuery";
import { ChannelDenied, ReverbClient, type EventHandler } from "@/data/realtime/reverbClient";

/** Broadcast names, exactly as Laravel's broadcastAs sends them. */
export const INBOX_EVENTS = {
  messageReceived: "MessageReceived",
  messageSent: "message.sent",
  messageStatus: "message.status_updated",
  stateChanged: "conversation.state_changed",
  visitorTyping: "visitor.typing",
  agentTyping: "agent.typing",
  ticketChanged: "ticket.state_changed",
} as const;

export type TypingSignal = { conversationId: string; fromAgent: boolean; isTyping: boolean; name: string; userId: number | null };
export type InboxSignal = { kind: "typing"; typing: TypingSignal } | { kind: "message"; message: Message };

type Listener = (signal: InboxSignal) => void;
const listeners = new Set<Listener>();

/** Typing and live-message signals for the open chat; cache updates happen here already. */
export function onInboxSignal(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
const emit = (signal: InboxSignal) => listeners.forEach((l) => l(signal));

export const messagesKey = (workspaceId: number, id: string) => ["messages", workspaceId, id] as const;
export const conversationKey = (workspaceId: number, id: string) => ["conversation", workspaceId, id] as const;

type MessagePages = InfiniteData<CursorPage<Message>, string | undefined>;

/** Adds a message to the newest page unless it is already there (own sends echo back). */
export function upsertMessage(data: MessagePages | undefined, message: Message): MessagePages | undefined {
  if (!data) return data;
  const exists = data.pages.some((p) => p.items.some((m) => m.id === message.id));
  if (exists) {
    return {
      ...data,
      pages: data.pages.map((p) => ({ ...p, items: p.items.map((m) => (m.id === message.id ? { ...m, ...message } : m)) })),
    };
  }
  const [first, ...rest] = data.pages;
  if (!first) return data;
  return { ...data, pages: [{ ...first, items: [message, ...first.items] }, ...rest] };
}

function toMessage(payload: Record<string, unknown>): Message | null {
  const parsed = MessageEventSchema.safeParse(payload.message ?? payload);
  if (!parsed.success) return null;
  const m = parsed.data;
  return {
    id: m.id,
    conversation_id: m.conversation_id,
    sender_type: m.sender_type,
    sender_name: m.raw_payload?.author_name ?? null,
    type: m.type,
    content: m.content,
    media_url: messageMediaUrl(m.id, m.media_url),
    delivery_status: m.delivery_status ?? null,
    is_internal_note: Boolean(m.raw_payload?.is_internal_note),
    created_at: m.created_at ?? null,
  };
}

function handlers(queryClient: QueryClient, workspaceId: number): Record<string, EventHandler> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  // A burst of events (AI replying, bulk sends) collapses into one list refresh.
  const refreshLists = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      void queryClient.invalidateQueries({ queryKey: ["inbox", workspaceId] });
      void queryClient.invalidateQueries({ queryKey: ["badges", workspaceId] });
    }, 600);
  };

  const onMessage: EventHandler = (payload) => {
    const message = toMessage(payload);
    if (!message) return;
    queryClient.setQueryData<MessagePages>(messagesKey(workspaceId, message.conversation_id), (d) => upsertMessage(d, message));
    emit({ kind: "message", message });
    refreshLists();
  };

  const onTyping =
    (fromAgent: boolean): EventHandler =>
    (payload) => {
      const parsed = TypingEventSchema.safeParse(payload);
      if (!parsed.success) return;
      const e = parsed.data;
      emit({
        kind: "typing",
        typing: {
          conversationId: e.conversation_id,
          fromAgent,
          isTyping: e.is_typing,
          name: (fromAgent ? e.agent_name : e.visitor_name) ?? "",
          userId: e.user_id ?? null,
        },
      });
    };

  return {
    [INBOX_EVENTS.messageReceived]: onMessage,
    [INBOX_EVENTS.messageSent]: onMessage,
    [INBOX_EVENTS.messageStatus]: (payload) => {
      const parsed = StatusEventSchema.safeParse(payload);
      if (!parsed.success) return;
      const { conversation_id, message_id, delivery_status } = parsed.data;
      queryClient.setQueryData<MessagePages>(messagesKey(workspaceId, conversation_id), (d) =>
        d
          ? {
              ...d,
              pages: d.pages.map((p) => ({
                ...p,
                items: p.items.map((m) => (m.id === message_id ? { ...m, delivery_status: delivery_status ?? m.delivery_status } : m)),
              })),
            }
          : d,
      );
    },
    [INBOX_EVENTS.stateChanged]: (payload) => {
      const parsed = StateChangeSchema.safeParse(payload);
      if (!parsed.success) return;
      const e = parsed.data;
      queryClient.setQueryData<Conversation>(conversationKey(workspaceId, e.conversation_id), (c) =>
        c
          ? {
              ...c,
              status: e.status ?? c.status,
              is_ai_handled: e.is_ai_handled ?? c.is_ai_handled,
              assigned_user_id: e.assigned_user_id ?? null,
              assignee: e.assigned_user ?? null,
            }
          : c,
      );
      refreshLists();
    },
    [INBOX_EVENTS.visitorTyping]: onTyping(false),
    [INBOX_EVENTS.agentTyping]: onTyping(true),
    [INBOX_EVENTS.ticketChanged]: () => void queryClient.invalidateQueries({ queryKey: ["tickets", workspaceId] }),
  };
}

/** Channel accounts seen in the cached inbox: the fallback for members refused the team channel. */
function knownChannelAccounts(queryClient: QueryClient, workspaceId: number): string[] {
  const ids = new Set<string>();
  for (const [, data] of queryClient.getQueriesData<InfiniteData<ConversationPage>>({ queryKey: ["inbox", workspaceId] })) {
    data?.pages.forEach((p) => p.items.forEach((c) => c.channel?.id && ids.add(c.channel.id)));
  }
  return [...ids];
}

/** One Reverb socket per workspace, mounted once in the app layout. */
export function useInboxRealtime(): void {
  const queryClient = useQueryClient();
  const workspaceId = useWorkspaceId();

  useEffect(() => {
    if (!workspaceId || !env.reverbEnabled) return;
    let live = true;
    const client = new ReverbClient({
      host: env.reverbHost,
      port: env.reverbPort,
      scheme: env.reverbScheme,
      appKey: env.reverbAppKey,
      origin: env.apiBaseUrl.match(/^https?:\/\/[^/]+/)?.[0],
      authorize: async (socketId, channel) => {
        try {
          return await realtimeApi.broadcastingAuth(socketId, channel);
        } catch (error) {
          if (error instanceof NetworkError) throw error;
          throw new ChannelDenied(channel);
        }
      },
      onReconnected: () => {
        for (const name of ["inbox", "messages", "conversation", "badges"]) {
          void queryClient.invalidateQueries({ queryKey: [name, workspaceId] });
        }
      },
    });
    const routes = handlers(queryClient, workspaceId);

    void (async () => {
      try {
        await client.subscribe(`private-teams.${workspaceId}`, routes);
      } catch (error) {
        if (!live) return;
        if (!(error instanceof ChannelDenied)) {
          if (__DEV__) console.warn("[realtime] connect failed; check REVERB_* env and allowed_origins", error);
          // A failed first connect has no drop to recover from: start the backoff here.
          client.checkAlive();
          return;
        }
        // Restricted members only get their own channel accounts.
        for (const id of knownChannelAccounts(queryClient, workspaceId)) {
          if (!live) return;
          await client.subscribe(`private-channel-accounts.${id}`, routes).catch(() => undefined);
        }
      }
    })();

    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") client.checkAlive();
    });
    return () => {
      live = false;
      sub.remove();
      client.disconnect();
    };
  }, [queryClient, workspaceId]);
}
