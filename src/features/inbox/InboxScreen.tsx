import { router, type Href } from "expo-router";
import { Bot, Plus, Search, StickyNote, UserRound, X } from "lucide-react-native";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { RefreshControl, Text, TextInput, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { PlanGate } from "@/components/app/PlanGate";
import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { FilterButton } from "@/components/ui/FilterButton";
import { FilterChips, type FilterChip } from "@/components/ui/FilterChips";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { OptionPickerModal, type PickerOption } from "@/components/ui/OptionPickerModal";
import { InboxListSkeleton, ListFooterSkeleton } from "@/components/ui/Skeleton";
import { TopProgressBar } from "@/components/ui/TopProgressBar";
import { rtlInputStyle } from "@/core/ui/rtlScroll";
import { cn } from "@/core/utils/cn";
import { timeAgo } from "@/core/utils/time";
import { inboxApi, type ConversationPage } from "@/data/api/inboxApi";
import { CHANNEL_TYPES, INBOX_FOLDERS, type Conversation, type InboxFolder } from "@/data/models/inbox";
import { useQueryClient } from "@tanstack/react-query";
import type { Badges } from "@/data/models/notifications";
import { useWorkspaceId, useWorkspaceInfinite, workspaceKey } from "@/data/query/workspaceQuery";
import { useDebounced } from "@/features/crm/ui";
import { channelLabel, ContactAvatar } from "@/features/inbox/channels";
import { NewChatSheet } from "@/features/inbox/NewChatSheet";
import { useThemeColors } from "@/features/settings/theme";
import { usePlanLocked } from "@/features/settings/hooks";
import { EmptyState, ErrorState, useIsRtl } from "@/features/settings/ui";
import Animated from "react-native-reanimated";
import { dockBottomPadding, useDockScroll } from "@/core/ui/dockScroll";
import { useFilterDim, usePullRefresh, useSwapSkeleton } from "@/core/ui/filterLoading";

const FOLDER_LABEL: Record<InboxFolder, string> = {
  all: "inbFolderAll",
  mine: "inbFolderMine",
  unassigned: "inbFolderUnassigned",
  unread: "inbFolderUnread",
  // Same words as the Home task, so the tab badge, this chip and Home all name one number.
  waiting: "waitingForYou",
  ai: "inbFolderAi",
  human: "inbFolderHuman",
  closed: "inbFolderClosed",
};

/** Preview line: who spoke last, or what kind of attachment it was. */
function usePreview() {
  const { t } = useTranslation();
  return useCallback(
    (c: Conversation) => {
      const last = c.last_message;
      if (!last) return t("inbNoMessages");
      const body =
        last.content.trim() ||
        (last.type === "image" ? t("msgPhoto") : last.type === "audio" ? t("msgAudio") : last.type === "video" ? t("msgVideo") : t("msgFile"));
      if (last.is_internal_note) return `${t("inbNote")}: ${body}`;
      if (last.sender_type === "agent") return `${t("inbYou")}: ${body}`;
      if (last.sender_type === "ai") return `${t("inbAi")}: ${body}`;
      return body;
    },
    [t],
  );
}

const InboxRow = memo(function InboxRow({
  item,
  preview,
  onOpen,
}: {
  item: Conversation;
  preview: string;
  onOpen: (id: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const colors = useThemeColors();
  const name = item.contact?.full_name || item.contact?.phone || t("inbUnknownContact");
  const unread = item.is_unread;
  const closed = item.status === "closed";
  const when = timeAgo(item.last_message_at, t, i18n.language);

  return (
    <AnimatedPressable
      onPress={() => onOpen(item.id)}
      accessibilityRole="button"
      accessibilityLabel={[name, unread ? t("ntfUnread") : null, channelLabel(item.channel?.type, t), preview, when]
        .filter(Boolean)
        .join(", ")}
      className="flex-row items-center gap-3 px-1 py-3"
    >
      <ContactAvatar name={name} channel={item.channel?.type ?? null} />
      <View className="flex-1 gap-1">
        <View className="flex-row items-center gap-2">
          <Text className={cn("flex-1 text-[15.5px] text-ink", unread ? "font-sans-bold" : "font-sans-semibold")}>
            {name}
          </Text>
          <Text className={cn("font-sans text-[12px]", unread ? "text-brand-dark" : "text-faint")}>{when}</Text>
        </View>
        <View className="flex-row items-center gap-2">
          {item.last_message?.is_internal_note ? <StickyNote size={13} strokeWidth={2} color={colors.warning} /> : null}
          <Text

            className={cn("flex-1 text-[13.5px]", unread ? "font-sans-medium text-text2" : "font-sans text-muted")}
          >
            {preview}
          </Text>
          {closed ? (
            <Text className="font-sans-medium text-[12px] leading-[18px] text-muted">{t("inbClosed")}</Text>
          ) : item.is_ai_handled ? (
            <Bot size={15} strokeWidth={1.9} color={colors.brand} accessibilityLabel={t("inbFolderAi")} />
          ) : (
            <UserRound size={15} strokeWidth={1.9} color={colors.text2} accessibilityLabel={t("inbFolderHuman")} />
          )}
          {unread ? <View className="h-2.5 w-2.5 rounded-full bg-brand" /> : null}
        </View>
      </View>
    </AnimatedPressable>
  );
});

function Separator() {
  return <View className="ms-[62px] h-px bg-divider" />;
}

export function InboxScreen({ initialFolder }: { initialFolder?: InboxFolder }) {
  const onDockScroll = useDockScroll();
  const dockInsets = useSafeAreaInsets();
  const { t } = useTranslation();
  const colors = useThemeColors();
  const isRtl = useIsRtl();
  const preview = usePreview();
  const locked = usePlanLocked();
  const [folder, setFolder] = useState<InboxFolder>(initialFolder ?? "all");
  const [channel, setChannel] = useState("all");
  const [searchText, setSearchText] = useState("");
  const [channelPicker, setChannelPicker] = useState(false);
  const [newChat, setNewChat] = useState(false);

  useEffect(() => {
    if (initialFolder) setFolder(initialFolder);
  }, [initialFolder]);

  const search = useDebounced(searchText);

  const query = useWorkspaceInfinite<ConversationPage>(
    ["inbox", { folder, channel, search }],
    (cursor) => inboxApi.conversations({ folder, channel, search }, cursor),
    { keepPrevious: true },
  );
  const { pulling, onRefresh } = usePullRefresh(query.refetch);
  const counts = query.data?.pages[0]?.counts ?? null;

  // One number for "waiting for a person": the list's counter feeds the tab badge, so they never disagree.
  const queryClient = useQueryClient();
  const workspaceId = useWorkspaceId();
  const waitingCount = query.isPlaceholderData ? undefined : counts?.waiting;
  useEffect(() => {
    if (waitingCount == null) return;
    queryClient.setQueryData<Badges>(workspaceKey(workspaceId, "badges"), (badges) =>
      badges && badges.waiting_conversations !== waitingCount ? { ...badges, waiting_conversations: waitingCount } : badges,
    );
  }, [queryClient, workspaceId, waitingCount]);
  const filterDim = useFilterDim(query.isPlaceholderData);
  const swapping = useSwapSkeleton(query.isPlaceholderData);
  const items = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);

  const chips = useMemo<FilterChip<InboxFolder>[]>(
    () =>
      INBOX_FOLDERS.map((key) => ({
        key,
        label: t(FOLDER_LABEL[key]),
        count: counts && key in counts && key !== "closed" ? counts[key] : undefined,
      })),
    [counts, t],
  );

  const channelOptions = useMemo<PickerOption<string>[]>(
    () => [{ value: "all", label: t("inbAllChannels") }, ...CHANNEL_TYPES.map((c) => ({ value: c, label: channelLabel(c, t) }))],
    [t],
  );

  const open = useCallback((id: string) => router.push(`/chat/${id}` as Href), []);
  const renderItem = useCallback(
    ({ item }: { item: Conversation }) => <InboxRow item={item} preview={preview(item)} onOpen={open} />,
    [open, preview],
  );
  const onEnd = useCallback(() => {
    if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
  }, [query]);
  const refresh = useCallback(() => void query.refetch(), [query]);
  const filtered = folder !== "all" || channel !== "all" || search.length > 0;

  return (
    <SafeAreaView edges={["top", "left", "right"]} className="flex-1 bg-page">
      <View className="w-full flex-1 px-5">
        <View className="flex-row items-center gap-3 pt-2 pb-3">
          <Text accessibilityRole="header" className="flex-1 font-sans-bold text-[24px] text-ink">
            {t("tabInbox")}
          </Text>
          {!locked ? (
            <AnimatedPressable
              onPress={() => setNewChat(true)}
              accessibilityRole="button"
              accessibilityLabel={t("inbNewChat")}
              className="h-10 w-10 items-center justify-center rounded-[12px] bg-brand"
            >
              <Plus size={19} strokeWidth={2} color="#FFFFFF" />
            </AnimatedPressable>
          ) : null}
        </View>

        <PlanGate>
          <View className="flex-row items-center gap-2 pb-2">
            <GlassSurface variant="card" radius={22} className="h-11 flex-1 flex-row items-center gap-2 px-3.5">
              <Search size={17} strokeWidth={1.9} color={colors.faint} />
              <TextInput
                value={searchText}
                onChangeText={setSearchText}
                placeholder={t("inbSearchHint")}
                placeholderTextColor={colors.placeholder}
                returnKeyType="search"
                autoCorrect={false}
                accessibilityLabel={t("inbSearchHint")}
                style={rtlInputStyle(isRtl)}
                className="flex-1 font-sans text-[15px] text-ink"
              />
              {searchText ? (
                <AnimatedPressable
                  onPress={() => setSearchText("")}
                  accessibilityRole="button"
                  accessibilityLabel={t("inbClearSearch")}
                  hitSlop={8}
                >
                  <X size={16} strokeWidth={2} color={colors.faint} />
                </AnimatedPressable>
              ) : null}
            </GlassSurface>
            <FilterButton
              onPress={() => setChannelPicker(true)}
              label={`${t("inbChannelFilter")}, ${channelOptions.find((o) => o.value === channel)?.label ?? ""}`}
              active={channel !== "all"}
            />
          </View>

          <View className="pb-1">
            <FilterChips chips={chips} value={folder} onChange={setFolder} maxVisible={3} />
            <TopProgressBar visible={query.isPlaceholderData} />
          </View>

          {query.data && !swapping ? (
            <Animated.FlatList
              data={items}
              keyExtractor={(c) => c.id}
              renderItem={renderItem}
              ItemSeparatorComponent={Separator}
              onEndReached={onEnd}
              onEndReachedThreshold={0.4}
          initialNumToRender={10}
          maxToRenderPerBatch={8}
          windowSize={7}
              onScroll={onDockScroll}
              scrollEventThrottle={16}
              style={filterDim}
              pointerEvents={query.isPlaceholderData ? "none" : "auto"}
              keyboardDismissMode="on-drag"
              contentContainerStyle={{ flexGrow: 1, paddingBottom: dockBottomPadding(dockInsets.bottom) }}
              refreshControl={<RefreshControl refreshing={pulling} onRefresh={onRefresh} tintColor={colors.brand} colors={[colors.brand]} />}
              ListEmptyComponent={
                filtered ? (
                  <EmptyState title={t("inbNoMatches")} />
                ) : (
                  <EmptyState title={t("inboxEmptyTitle")} body={t("inboxEmptySubtitle")} />
                )
              }
              ListFooterComponent={query.isFetchingNextPage ? <ListFooterSkeleton /> : undefined}
            />
          ) : query.isError ? (
            <ErrorState onRetry={refresh} />
          ) : (
            <View className="pt-2">
              <InboxListSkeleton rows={8} />
            </View>
          )}
        </PlanGate>
      </View>

      <OptionPickerModal
        visible={channelPicker}
        title={t("inbChannelFilter")}
        options={channelOptions}
        selectedValue={channel}
        onSelect={(o) => {
          setChannel(o.value);
          setChannelPicker(false);
        }}
        onClose={() => setChannelPicker(false)}
      />
      <NewChatSheet visible={newChat} onClose={() => setNewChat(false)} />
    </SafeAreaView>
  );
}
