import { router, type Href } from "expo-router";
import { Plus } from "lucide-react-native";
import { memo, useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, RefreshControl, Text, View } from "react-native";

import { PlanGate } from "@/components/app/PlanGate";
import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { FilterChips } from "@/components/ui/FilterChips";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { TicketListSkeleton } from "@/components/ui/Skeleton";
import { TopProgressBar } from "@/components/ui/TopProgressBar";
import { metaLine } from "@/core/utils/bidi";
import { usePullRefresh, useSwapSkeleton } from "@/core/ui/filterLoading";
import { useThemeColors } from "@/features/settings/theme";
import { timeAgo } from "@/core/utils/time";
import { ticketsApi, type TicketPage } from "@/data/api/crmApi";
import { TICKET_PRIORITIES, TICKET_STATUSES, type Ticket } from "@/data/models/crm";
import { useWorkspaceInfinite } from "@/data/query/workspaceQuery";
import { HeaderButton, ListFooter, ListSeparator, SearchField, StatRow, useDebounced } from "@/features/crm/ui";
import { usePlanLocked } from "@/features/settings/hooks";
import { TicketFormSheet } from "@/features/tickets/TicketFormSheet";
import { EmptyState, ErrorState, Pill, SettingsPage, type PillTone } from "@/features/settings/ui";

export function priorityTone(p: string): PillTone {
  return p === "urgent" ? "danger" : p === "high" ? "warning" : p === "medium" ? "info" : "neutral";
}

export function ticketStatusTone(s: string): PillTone {
  return s === "resolved" || s === "closed" ? "success" : s === "new" ? "info" : s === "on_hold" || s === "pending" ? "warning" : "neutral";
}

const TicketRow = memo(function TicketRow({ item }: { item: Ticket }) {
  const { t, i18n } = useTranslation();
  const meta = metaLine([`#${item.number}`, item.contact_name, item.assigned_name ?? t("tktUnassigned"), item.created_at ? timeAgo(item.created_at, t, i18n.language) : null]);
  return (
    <AnimatedPressable onPress={() => router.push(`/tickets/${item.id}` as Href)} accessibilityRole="button" accessibilityLabel={`${item.subject}, ${t(`tktStatus_${item.status}`)}`}>
      <GlassSurface variant="card" className="gap-2 p-3.5">
        <View className="flex-row items-start gap-2">
          <Text className="flex-1 font-sans-semibold text-[15px] leading-[21px] text-ink">
            {item.subject}
          </Text>
          <Pill label={t(`tktPriority_${item.priority}`, { defaultValue: item.priority })} tone={priorityTone(item.priority)} />
        </View>
        <View className="flex-row items-center gap-2">
          <Text className="flex-1 font-sans text-[12.5px] text-muted">
            {meta}
          </Text>
          <Pill label={t(`tktStatus_${item.status}`, { defaultValue: item.status })} tone={ticketStatusTone(item.status)} />
        </View>
      </GlassSurface>
    </AnimatedPressable>
  );
});

export function TicketsScreen() {
  const { t } = useTranslation();
  const locked = usePlanLocked();
  const [status, setStatus] = useState("all");
  const [priority, setPriority] = useState("all");
  const [searchText, setSearchText] = useState("");
  const search = useDebounced(searchText);
  const query = useWorkspaceInfinite<TicketPage>(["tickets", { status, priority, search }], (cursor) => ticketsApi.list({ status, priority, search }, cursor), {
    enabled: !locked,
    keepPrevious: true,
  });
  const colors = useThemeColors();
  const { pulling, onRefresh } = usePullRefresh(query.refetch);
  const swapping = useSwapSkeleton(query.isPlaceholderData);
  const items = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);
  const stats = query.data?.pages[0]?.stats ?? null;
  const canManage = query.data?.pages[0]?.canManage ?? false;
  const assignees = query.data?.pages[0]?.assignees ?? [];
  const [creating, setCreating] = useState(false);
  const onEnd = useCallback(() => {
    if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
  }, [query]);
  const filtered = status !== "all" || priority !== "all" || search.length > 0;

  return (
    <SettingsPage
      title={t("navTickets")}
      scroll={false}
      fallback="/(app)/(tabs)/home"
      right={
        canManage ? (
          <HeaderButton primary label={t("tktNew")} onPress={() => setCreating(true)}>
            <Plus size={19} strokeWidth={2} color="#FFFFFF" />
          </HeaderButton>
        ) : undefined
      }
    >
      <PlanGate>
        <FlatList
          data={query.data && !swapping ? items : []}
          keyExtractor={(x) => String(x.id)}
          renderItem={({ item }) => <TicketRow item={item} />}
          ItemSeparatorComponent={ListSeparator}
          onEndReached={onEnd}
          onEndReachedThreshold={0.4}
          keyboardDismissMode="on-drag"
          contentContainerClassName="pb-12"
          refreshControl={<RefreshControl refreshing={pulling} onRefresh={onRefresh} tintColor={colors.brand} colors={[colors.brand]} />}
          ListHeaderComponent={
            <View className="gap-3 pb-3">
              <StatRow
                cells={
                  query.data
                    ? [
                        { label: t("tktActive"), value: stats?.active ?? 0 },
                        { label: t("tktUnassigned"), value: stats?.unassigned ?? 0 },
                        { label: t("tktSlaBreached"), value: stats?.sla_breached ?? 0 },
                      ]
                    : null
                }
              />
              <SearchField value={searchText} onChange={setSearchText} placeholder={t("tktSearchHint")} />
              <FilterChips
                chips={[{ key: "all", label: t("inbFolderAll") }, ...TICKET_STATUSES.map((s) => ({ key: s as string, label: t(`tktStatus_${s}`) }))]}
                value={status}
                onChange={setStatus}
                maxVisible={3}
              />
              <FilterChips
                chips={[{ key: "all", label: t("tktAnyPriority") }, ...TICKET_PRIORITIES.map((p) => ({ key: p as string, label: t(`tktPriority_${p}`) }))]}
                value={priority}
                onChange={setPriority}
                maxVisible={3}
              />
              <TopProgressBar visible={query.isPlaceholderData} />
            </View>
          }
          ListEmptyComponent={
            query.data && !swapping ? (
              <EmptyState title={t(filtered ? "tktNoMatches" : "tktEmptyTitle")} body={filtered ? undefined : t("tktEmptyBody")} />
            ) : query.isError ? (
              <ErrorState onRetry={() => void query.refetch()} />
            ) : (
              <TicketListSkeleton rows={5} />
            )
          }
          ListFooterComponent={<ListFooter loading={query.isFetchingNextPage} />}
        />
      </PlanGate>
      <TicketFormSheet visible={creating} assignees={assignees} onClose={() => setCreating(false)} />
    </SettingsPage>
  );
}
