import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  Bell,
  BookOpen,
  Check,
  CheckCheck,
  CreditCard,
  MessageCircle,
  Puzzle,
  ShieldCheck,
  ShoppingBag,
  Ticket,
  Trash2,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react-native";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, RefreshControl, Text, View } from "react-native";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { FilterChips, type FilterChip } from "@/components/ui/FilterChips";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { ListFooterSkeleton, NotificationListSkeleton } from "@/components/ui/Skeleton";
import { TopProgressBar } from "@/components/ui/TopProgressBar";
import { SwipeRow } from "@/components/ui/SwipeRow";
import { timeAgo } from "@/core/utils/time";
import { cn } from "@/core/utils/cn";
import { notificationsApi } from "@/data/api/notificationsApi";
import type { AppNotification } from "@/data/models/notifications";
import { useInvalidate, useWorkspaceId, useWorkspaceMutation } from "@/data/query/workspaceQuery";
import {
  notificationHref,
  patchNotificationsRead,
  useBadges,
  useNotifications,
} from "@/features/notifications/hooks";
import { matchesSearch, SearchField } from "@/features/crm/ui";
import { useThemeColors } from "@/features/settings/theme";
import {
  ConfirmSheet,
  DirChevron,
  EmptyState,
  ErrorState,
  SettingsPage,
} from "@/features/settings/ui";
import Animated from "react-native-reanimated";
import { useFilterDim, usePullRefresh, useSwapSkeleton } from "@/core/ui/filterLoading";

const ICONS: Record<string, LucideIcon> = {
  orders: ShoppingBag,
  inbox: MessageCircle,
  tickets: Ticket,
  knowledge: BookOpen,
  billing: CreditCard,
  security: ShieldCheck,
  team: Users,
  automations: Zap,
  integrations: Puzzle,
};

const TONES: Record<string, { bg: string; fg: "success" | "warning" | "danger" | "info" | "brand" }> = {
  success: { bg: "bg-success-bg", fg: "success" },
  warning: { bg: "bg-warning-bg", fg: "warning" },
  danger: { bg: "bg-danger-bg", fg: "danger" },
};

const ALL = "all";
const UNREAD = "unread";

const NotificationRow = memo(function NotificationRow({
  item,
  onOpen,
  onRead,
}: {
  item: AppNotification;
  onOpen: (item: AppNotification) => void;
  onRead: (item: AppNotification) => void;
}) {
  const { t, i18n } = useTranslation();
  const colors = useThemeColors();
  const Icon = ICONS[item.category.key] ?? Bell;
  const tone = TONES[item.category.tone] ?? { bg: "bg-brand-soft", fg: "brand" as const };
  const unread = item.read_at == null;
  const opens = notificationHref(item.target) != null;
  const when = timeAgo(item.created_at, t, i18n.language);

  return (
    <SwipeRow
      actions={
        unread ? [{ key: "read", label: t("ntfMarkRead"), Icon: Check, tone: "brand", onPress: () => onRead(item) }] : []
      }
    >
    <AnimatedPressable
      onPress={() => onOpen(item)}
      accessibilityRole="button"
      accessibilityLabel={[unread ? t("ntfUnread") : null, item.category.label, item.title, when]
        .filter(Boolean)
        .join(", ")}
    >
      <GlassSurface variant="card" className={cn(unread && "bg-brand-soft/40")}>
        <View className="flex-row items-start gap-3 p-3.5">
          <View className={cn("h-9 w-9 items-center justify-center rounded-[10px]", tone.bg)}>
            <Icon size={18} strokeWidth={1.75} color={colors[tone.fg]} />
          </View>
          <View className="flex-1 gap-1">
            <View className="flex-row items-center gap-2">
              {item.category.label ? (
                <Text className="shrink font-sans-medium text-[12px] text-muted">
                  {item.category.label}
                </Text>
              ) : null}
              <Text className="font-sans text-[12px] leading-[18px] text-muted">{when}</Text>
              {unread ? <View className="h-2 w-2 rounded-full bg-brand" /> : null}
            </View>
            <Text

              className={cn("text-[14.5px] leading-[21px] text-ink", unread ? "font-sans-semibold" : "font-sans")}
            >
              {item.title}
            </Text>
          </View>
          {opens ? <DirChevron size={16} /> : null}
        </View>
      </GlassSurface>
    </AnimatedPressable>
    </SwipeRow>
  );
});

export function NotificationsScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const queryClient = useQueryClient();
  const workspaceId = useWorkspaceId();
  const [filter, setFilter] = useState<string>(ALL);
  const [confirmClear, setConfirmClear] = useState(false);

  const category = filter === ALL || filter === UNREAD ? null : filter;
  const query = useNotifications({ unreadOnly: filter === UNREAD, category });
  const filterDim = useFilterDim(query.isPlaceholderData);
  const swapping = useSwapSkeleton(query.isPlaceholderData);
  const first = query.data?.pages[0];
  const [search, setSearch] = useState("");
  const items = useMemo(() => (query.data?.pages.flatMap((p) => p.items) ?? []).filter((n) => matchesSearch(search, n.title, n.type)), [query.data, search]);

  const invalidate = useInvalidate();
  const badges = useBadges();

  // Patch every cached notifications list so a tap reads instantly, then let the server confirm.
  const patchRead = useCallback(
    (id: string | null) => patchNotificationsRead(queryClient, workspaceId, id),
    [queryClient, workspaceId],
  );

  // The bell count changed on the server (a new notification, or another device read one) and no longer
  // matches this list: reload it once. Our own optimistic reads move list and badge together, so they never trigger it.
  const unreadOnServer = badges?.unread_notifications;
  const unreadInList = first?.unreadCount;
  const lastBadge = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (unreadOnServer == null) return;
    const previous = lastBadge.current;
    lastBadge.current = unreadOnServer;
    if (previous == null || previous === unreadOnServer) return;
    if (unreadInList != null && unreadInList !== unreadOnServer) invalidate("notifications");
  }, [unreadOnServer, unreadInList, invalidate]);

  // The optimistic patch is exact, so success only refreshes the bell; a failure reloads the lists to undo it.
  const markRead = useWorkspaceMutation({
    mutationFn: notificationsApi.markRead,
    invalidate: ["badges"],
    onError: () => invalidate("notifications", "badges"),
  });
  const markAll = useWorkspaceMutation({
    mutationFn: notificationsApi.markAllRead,
    invalidate: ["notifications", "badges", "dashboard"],
    success: t("ntfAllRead"),
    onSuccess: () => patchRead(null),
  });
  const clearAll = useWorkspaceMutation({
    mutationFn: notificationsApi.clearAll,
    invalidate: ["notifications", "badges", "dashboard"],
    success: t("ntfCleared"),
    onSuccess: () => setConfirmClear(false),
  });

  const read = useCallback(
    (item: AppNotification) => {
      if (item.read_at != null) return;
      patchRead(item.id);
      markRead.mutate(item.id);
    },
    [markRead, patchRead],
  );

  const open = useCallback(
    (item: AppNotification) => {
      read(item);
      const href = notificationHref(item.target);
      if (href) router.push(href);
    },
    [read],
  );

  const chips = useMemo<FilterChip[]>(
    () => [
      { key: ALL, label: t("ntfAll") },
      { key: UNREAD, label: t("ntfUnread"), count: first?.unreadCount },
      ...(first?.categories ?? []).map((c) => ({ key: c.key, label: c.label || c.key, count: c.count })),
    ],
    [first, t],
  );

  const renderItem = useCallback(
    ({ item }: { item: AppNotification }) => <NotificationRow item={item} onOpen={open} onRead={read} />,
    [open, read],
  );
  const onEnd = useCallback(() => {
    if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
  }, [query]);
  const refresh = useCallback(() => void query.refetch(), [query]);
  const { pulling, onRefresh } = usePullRefresh(query.refetch);

  const hasAny = items.length > 0;
  const actions = (
    <View className="flex-row items-center gap-1">
      <AnimatedPressable
        onPress={() => markAll.mutate()}
        disabled={!first?.unreadCount || markAll.isPending}
        accessibilityRole="button"
        accessibilityLabel={t("ntfMarkAllRead")}
        className={cn("h-10 w-10 items-center justify-center", !first?.unreadCount && "opacity-40")}
      >
        {markAll.isPending ? (
          <ActivityIndicator size="small" color={colors.brand} />
        ) : (
          <CheckCheck size={20} strokeWidth={1.75} color={colors.ink} />
        )}
      </AnimatedPressable>
      <AnimatedPressable
        onPress={() => setConfirmClear(true)}
        disabled={!hasAny}
        accessibilityRole="button"
        accessibilityLabel={t("ntfClearAll")}
        className={cn("h-10 w-10 items-center justify-center", !hasAny && "opacity-40")}
      >
        <Trash2 size={19} strokeWidth={1.75} color={colors.ink} />
      </AnimatedPressable>
    </View>
  );

  return (
    <SettingsPage title={t("notifications")} right={actions} scroll={false}>
      <View className="gap-3 pb-2">
        <SearchField value={search} onChange={setSearch} placeholder={t("searchHint")} />
        <FilterChips chips={chips} value={filter} onChange={setFilter} maxVisible={3} />
        <TopProgressBar visible={query.isPlaceholderData} />
      </View>
      {query.data && !swapping ? (
        <Animated.FlatList
          style={filterDim}
          pointerEvents={query.isPlaceholderData ? "none" : "auto"}
          data={items}
          keyExtractor={(n) => n.id}
          renderItem={renderItem}
          contentContainerClassName="gap-2.5 pb-12"
          onEndReached={onEnd}
          onEndReachedThreshold={0.4}
          initialNumToRender={10}
          maxToRenderPerBatch={8}
          windowSize={7}
          refreshControl={<RefreshControl refreshing={pulling} onRefresh={onRefresh} tintColor={colors.brand} colors={[colors.brand]} />}
          ListEmptyComponent={
            <EmptyState
              title={filter === UNREAD ? t("ntfNoUnread") : t("ntfEmptyTitle")}
              body={t("ntfEmptyBody")}
            />
          }
          ListFooterComponent={query.isFetchingNextPage ? <ListFooterSkeleton /> : undefined}
        />
      ) : query.isError ? (
        <ErrorState onRetry={refresh} />
      ) : (
        <NotificationListSkeleton rows={7} />
      )}
      <ConfirmSheet
        visible={confirmClear}
        title={t("ntfClearTitle")}
        body={t("ntfClearBody")}
        confirmLabel={t("ntfClearAll")}
        destructive
        loading={clearAll.isPending}
        onConfirm={() => clearAll.mutate()}
        onClose={() => setConfirmClear(false)}
      />
    </SettingsPage>
  );
}
