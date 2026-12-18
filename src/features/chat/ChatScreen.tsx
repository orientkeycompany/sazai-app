import { router } from "expo-router";
import { ArrowLeft, ArrowRight, Bot, CheckCircle2, EllipsisVertical, UserRound } from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { latinDigits, latinLocale } from "@/core/utils/money";
import { PlanGate } from "@/components/app/PlanGate";
import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { SkeletonBox } from "@/components/ui/Skeleton";
import { cn } from "@/core/utils/cn";
import type { Message } from "@/data/models/inbox";
import { ChatActionsSheet } from "@/features/chat/ChatSheets";
import { Composer } from "@/features/chat/Composer";
import { useChatActions, useConversation, useMarkRead, useMessages, useTypingState } from "@/features/chat/hooks";
import { MessageBubble } from "@/features/chat/MessageBubble";
import { CustomerSheet } from "@/features/customers/CustomerSheet";
import { channelLabel, ContactAvatar } from "@/features/inbox/channels";
import { useThemeColors } from "@/features/settings/theme";
import { ErrorState, useIsRtl } from "@/features/settings/ui";
import { useSessionStore } from "@/state/sessionStore";
import { showToast } from "@/state/toastStore";

function useClock() {
  const { i18n } = useTranslation();
  return useMemo(() => {
    let fmt: Intl.DateTimeFormat | null = null;
    try {
      fmt = new Intl.DateTimeFormat(latinLocale(i18n.language), { hour: "numeric", minute: "2-digit", day: "numeric", month: "short" });
    } catch {
      fmt = null;
    }
    return (iso: string | null) => {
      if (!iso) return "";
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return "";
      return fmt ? latinDigits(fmt.format(d)) : d.toISOString().slice(11, 16);
    };
  }, [i18n.language]);
}

function ChatSkeleton() {
  return (
    <View className="flex-1 justify-end gap-3 px-4 pb-4">
      {[220, 160, 260, 140, 200].map((w, i) => (
        <SkeletonBox key={i} style={{ width: w }} className={cn("h-12 rounded-[18px]", i % 2 ? "self-end" : "self-start")} />
      ))}
    </View>
  );
}

export function ChatScreen({ id }: { id: string }) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const isRtl = useIsRtl();
  const myId = useSessionStore((s) => s.user?.id ?? null);
  const conversation = useConversation(id);
  const messages = useMessages(id);
  const typing = useTypingState(id);
  const actions = useChatActions(id);
  const clock = useClock();
  const [actionsOpen, setActionsOpen] = useState(false);
  const [customerId, setCustomerId] = useState<string | null>(null);
  useMarkRead(id, Boolean(conversation.data));

  const busy =
    actions.toggleAi.isPending || actions.setStatus.isPending || actions.assign.isPending || actions.runMacro.isPending;

  const items = useMemo(() => messages.data?.pages.flatMap((p) => p.items) ?? [], [messages.data]);
  // Inverted list: the next index is the older message; repeat a sender's name only when the sender changes.
  const renderItem = useCallback(
    ({ item, index }: { item: Message; index: number }) => {
      const older = items[index + 1];
      const same =
        !!older &&
        older.sender_type === item.sender_type &&
        older.sender_name === item.sender_name &&
        older.is_internal_note === item.is_internal_note;
      return <MessageBubble message={item} time={clock(item.created_at)} showName={!same} />;
    },
    [clock, items],
  );
  const onEnd = useCallback(() => {
    if (messages.hasNextPage && !messages.isFetchingNextPage) void messages.fetchNextPage();
  }, [messages]);

  const back = () => (router.canGoBack() ? router.back() : router.replace("/(app)/(tabs)/inbox"));
  const c = conversation.data;
  const name = c?.contact?.full_name || c?.contact?.phone || t("inbUnknownContact");
  const Arrow = isRtl ? ArrowRight : ArrowLeft;

  const banner = !c
    ? null
    : c.status === "closed"
      ? { Icon: CheckCircle2, text: t("chatBannerClosed"), tone: "bg-field text-muted" }
      : c.is_ai_handled
        ? { Icon: Bot, text: t("chatBannerAi"), tone: "bg-brand-soft text-brand-dark" }
        : c.assigned_user_id === myId
          ? { Icon: UserRound, text: t("chatBannerYou"), tone: "bg-success-bg text-success" }
          : c.assignee
            ? { Icon: UserRound, text: t("chatBannerAssigned", { name: c.assignee.name }), tone: "bg-info-bg text-info" }
            : { Icon: UserRound, text: t("chatBannerTeam"), tone: "bg-warning-bg text-warning" };

  const run = <T,>(mutation: { mutateAsync: (v: T) => Promise<unknown> }, value: T, success: string) => {
    setActionsOpen(false);
    void mutation.mutateAsync(value).then(() => showToast(success, { tone: "success" }), () => undefined);
  };

  return (
    <SafeAreaView edges={["top", "left", "right"]} className="flex-1 bg-page">
      <View className="flex-row items-center gap-2 border-b border-divider px-3 pt-1 pb-2.5">
        <AnimatedPressable
          onPress={back}
          accessibilityRole="button"
          accessibilityLabel={t("back")}
          className="h-10 w-10 items-center justify-center rounded-full"
        >
          <Arrow size={20} strokeWidth={1.8} color={colors.ink} />
        </AnimatedPressable>
        <AnimatedPressable
          disabled={!c?.contact}
          onPress={() => c?.contact && setCustomerId(c.contact.id)}
          accessibilityRole="button"
          accessibilityLabel={`${name}, ${t("chatCustomerDetails")}`}
          className="flex-1 flex-row items-center gap-2.5"
        >
          {c ? <ContactAvatar name={name} channel={c.channel?.type ?? null} size={38} /> : <SkeletonBox className="h-[38px] w-[38px] rounded-full" />}
          <View className="flex-1">
            <Text className="font-sans-bold text-[16px] text-ink">
              {c ? name : " "}
            </Text>
            <Text className="font-sans text-[12px] text-muted">
              {typing.contact
                ? t("chatContactTyping")
                : typing.teammate
                  ? t("chatTeammateTyping", { name: typing.teammate })
                  : c
                    ? channelLabel(c.channel?.type, t)
                    : ""}
            </Text>
          </View>
        </AnimatedPressable>
        <AnimatedPressable
          disabled={!c}
          onPress={() => setActionsOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={t("chatActions")}
          className="h-10 w-10 items-center justify-center rounded-full"
        >
          {busy ? <ActivityIndicator size="small" color={colors.brand} /> : <EllipsisVertical size={20} strokeWidth={1.8} color={colors.ink} />}
        </AnimatedPressable>
      </View>

      <PlanGate>
        {banner ? (
          <View className={cn("flex-row items-center justify-center gap-1.5 px-4 py-1.5", banner.tone.split(" ")[0])}>
            <banner.Icon size={14} strokeWidth={2} color={colors.text2} />
            <Text className={cn("font-sans-medium text-[12.5px]", banner.tone.split(" ")[1])}>
              {banner.text}
            </Text>
          </View>
        ) : null}

        <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
          {messages.data ? (
            <FlatList
              data={items}
              inverted
              keyExtractor={(m) => m.id}
              renderItem={renderItem}
              onEndReached={onEnd}
              onEndReachedThreshold={0.3}
              keyboardDismissMode="interactive"
              keyboardShouldPersistTaps="handled"
              contentContainerClassName="px-4 py-3"
              ListFooterComponent={
                messages.isFetchingNextPage ? (
                  <View className="py-3">
                    <ActivityIndicator color={colors.brand} />
                  </View>
                ) : undefined
              }
              ListEmptyComponent={
                <View style={{ transform: [{ scaleY: -1 }] }} className="items-center py-16">
                  <Text className="font-sans text-[14px] text-muted">{t("chatNoMessages")}</Text>
                </View>
              }
            />
          ) : messages.isError || conversation.isError ? (
            <ErrorState
              onRetry={() => {
                void conversation.refetch();
                void messages.refetch();
              }}
            />
          ) : (
            <ChatSkeleton />
          )}

          {c ? (
            <Composer
              conversationId={id}
              aiHandling={c.is_ai_handled && c.status !== "closed"}
              closed={c.status === "closed"}
              sending={actions.send.isPending}
              takingOver={actions.toggleAi.isPending}
              onSend={(input) => actions.send.mutateAsync(input)}
              onTakeOver={() => run(actions.toggleAi, undefined, t("chatTakenOver"))}
            />
          ) : null}
        </KeyboardAvoidingView>
      </PlanGate>

      {c ? (
        <ChatActionsSheet
          visible={actionsOpen}
          conversation={c}
          busy={busy}
          onToggleAi={() => run(actions.toggleAi, undefined, c.is_ai_handled ? t("chatTakenOver") : t("chatHandedBack"))}
          onStatus={(status) => run(actions.setStatus, status, status === "closed" ? t("chatClosedToast") : t("chatReopenedToast"))}
          onAssign={(userId) => run(actions.assign, userId, userId === null ? t("chatUnassignedToast") : t("chatAssignedToast"))}
          onMacro={(macroId) => run(actions.runMacro, macroId, t("chatMacroDone"))}
          onCustomer={() => {
            setActionsOpen(false);
            if (c.contact) setTimeout(() => setCustomerId(c.contact?.id ?? null), 250);
          }}
          onClose={() => setActionsOpen(false)}
        />
      ) : null}
      <CustomerSheet contactId={customerId} currentConversationId={id} onClose={() => setCustomerId(null)} />
    </SafeAreaView>
  );
}
