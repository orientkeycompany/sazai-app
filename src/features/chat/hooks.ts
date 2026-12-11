import { useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";

import type { CursorPage } from "@/data/api/cursor";
import { inboxApi, type SendInput } from "@/data/api/inboxApi";
import type { Conversation, ConversationStatus, Message } from "@/data/models/inbox";
import { useWorkspaceId, useWorkspaceInfinite, useWorkspaceMutation, useWorkspaceQuery } from "@/data/query/workspaceQuery";
import { conversationKey, messagesKey, onInboxSignal, upsertMessage } from "@/data/realtime/inboxRealtime";
import { useSessionStore } from "@/state/sessionStore";

type MessagePages = InfiniteData<CursorPage<Message>, string | undefined>;

const TYPING_TTL_MS = 6_000;
const TYPING_THROTTLE_MS = 3_000;

export function useConversation(id: string) {
  return useWorkspaceQuery(["conversation", id], () => inboxApi.show(id), { staleTime: 30_000 });
}

export function useMessages(id: string) {
  return useWorkspaceInfinite(["messages", id], (cursor) => inboxApi.messages(id, cursor), { staleTime: 30_000 });
}

/** Writes a fresh conversation from an action response into the cache, then refreshes lists. */
function useConversationWriter(id: string) {
  const queryClient = useQueryClient();
  const workspaceId = useWorkspaceId() ?? 0;
  return useCallback(
    (conversation: Conversation) => queryClient.setQueryData(conversationKey(workspaceId, id), conversation),
    [id, queryClient, workspaceId],
  );
}

export function useChatActions(id: string) {
  const write = useConversationWriter(id);
  const queryClient = useQueryClient();
  const workspaceId = useWorkspaceId() ?? 0;

  const toggleAi = useWorkspaceMutation({ mutationFn: () => inboxApi.toggleAi(id), invalidate: ["inbox"], onSuccess: write });
  const setStatus = useWorkspaceMutation({
    mutationFn: (status: ConversationStatus) => inboxApi.setStatus(id, status),
    invalidate: ["inbox", "badges"],
    onSuccess: write,
  });
  const assign = useWorkspaceMutation({
    mutationFn: (userId: number | null) => inboxApi.assign(id, userId),
    invalidate: ["inbox"],
    onSuccess: write,
  });
  const runMacro = useWorkspaceMutation({
    mutationFn: (macroId: number) => inboxApi.runMacro(id, macroId),
    invalidate: ["inbox", "conversation", "messages"],
  });
  const send = useWorkspaceMutation({
    mutationFn: (input: SendInput) => inboxApi.send(id, input),
    invalidate: ["inbox"],
    onSuccess: (message, input) => {
      queryClient.setQueryData<MessagePages>(messagesKey(workspaceId, id), (d) => upsertMessage(d, message));
      if (input.resolve) void queryClient.invalidateQueries({ queryKey: conversationKey(workspaceId, id) });
    },
  });

  return { toggleAi, setStatus, assign, runMacro, send };
}

/** Marks the chat read when it opens, so badges and the inbox dot clear. */
export function useMarkRead(id: string, enabled: boolean) {
  const queryClient = useQueryClient();
  const workspaceId = useWorkspaceId() ?? 0;
  useEffect(() => {
    if (!enabled) return;
    const mark = () =>
      void inboxApi
        .markRead(id)
        .then(() => {
          void queryClient.invalidateQueries({ queryKey: ["badges", workspaceId] });
          void queryClient.invalidateQueries({ queryKey: ["inbox", workspaceId] });
        })
        .catch(() => undefined);
    mark();
    // A customer message while the chat is open makes it unread again on the server.
    return onInboxSignal((s) => {
      if (s.kind === "message" && s.message.conversation_id === id && s.message.sender_type === "contact") mark();
    });
  }, [enabled, id, queryClient, workspaceId]);
}

export interface TypingState {
  contact: boolean;
  teammate: string | null;
}

/** Who is typing right now; the server stops sending after a few seconds, so silence means stopped. */
export function useTypingState(id: string): TypingState {
  const myId = useSessionStore((s) => s.user?.id ?? null);
  const [state, setState] = useState<TypingState>({ contact: false, teammate: null });
  const timers = useRef<{ contact?: ReturnType<typeof setTimeout>; teammate?: ReturnType<typeof setTimeout> }>({});

  useEffect(() => {
    const t = timers.current;
    const off = onInboxSignal((signal) => {
      if (signal.kind === "message") {
        if (signal.message.conversation_id === id && signal.message.sender_type === "contact") {
          clearTimeout(t.contact);
          setState((s) => ({ ...s, contact: false }));
        }
        return;
      }
      const e = signal.typing;
      if (e.conversationId !== id) return;
      if (e.fromAgent) {
        // Own typing echoes back on the team channel.
        if (e.userId !== null && e.userId === myId) return;
        clearTimeout(t.teammate);
        if (e.isTyping) t.teammate = setTimeout(() => setState((s) => ({ ...s, teammate: null })), TYPING_TTL_MS);
        setState((s) => ({ ...s, teammate: e.isTyping ? e.name || "…" : null }));
      } else {
        clearTimeout(t.contact);
        if (e.isTyping) t.contact = setTimeout(() => setState((s) => ({ ...s, contact: false })), TYPING_TTL_MS);
        setState((s) => ({ ...s, contact: e.isTyping }));
      }
    });
    return () => {
      off();
      clearTimeout(t.contact);
      clearTimeout(t.teammate);
    };
  }, [id, myId]);

  return state;
}

/** Throttled "I'm typing" pings, with a stop when the draft empties, is sent, or the chat closes. */
export function useOwnTyping(id: string) {
  const last = useRef(0);
  const active = useRef(false);

  const stop = useCallback(() => {
    if (!active.current) return;
    active.current = false;
    last.current = 0;
    void inboxApi.typing(id, false).catch(() => undefined);
  }, [id]);

  const onDraftChange = useCallback(
    (draft: string) => {
      if (!draft.trim()) return stop();
      const now = Date.now();
      if (now - last.current < TYPING_THROTTLE_MS) return;
      last.current = now;
      active.current = true;
      void inboxApi.typing(id, true).catch(() => undefined);
    },
    [id, stop],
  );

  useEffect(() => stop, [stop]);
  return { onDraftChange, stop };
}
