import { router, type Href } from "expo-router";
import { Bot, Search, X } from "lucide-react-native";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { RefreshControl, Text, TextInput, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { RollingNumber } from "@/components/ui/RollingNumber";
import { PlanGate } from "@/components/app/PlanGate";
import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { FilterChips, type FilterChip } from "@/components/ui/FilterChips";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { ListFooterSkeleton, OrderListSkeleton, SkeletonBox } from "@/components/ui/Skeleton";
import { TopProgressBar } from "@/components/ui/TopProgressBar";
import { rtlInputStyle } from "@/core/ui/rtlScroll";
import { metaLine } from "@/core/utils/bidi";
import { formatNumber, formatPercent, money } from "@/core/utils/money";
import { timeAgo } from "@/core/utils/time";
import { ordersApi, type OrderPage } from "@/data/api/crmApi";
import { ORDER_STATUSES, type OrderStatus, type OrderSummary } from "@/data/models/commerce";
import type { Order } from "@/data/models/crm";
import { useWorkspaceInfinite } from "@/data/query/workspaceQuery";
import { useDebounced } from "@/features/crm/ui";
import { channelLabel } from "@/features/inbox/channels";
import { ORDER_STATUS } from "@/features/orders/orderStatus";
import { usePlanLocked } from "@/features/settings/hooks";
import { useThemeColors } from "@/features/settings/theme";
import { EmptyState, ErrorState, Pill, useIsRtl } from "@/features/settings/ui";
import Animated from "react-native-reanimated";
import { dockBottomPadding, useDockScroll } from "@/core/ui/dockScroll";
import { useFilterDim, usePullRefresh, useSwapSkeleton } from "@/core/ui/filterLoading";

type Filter = "all" | OrderStatus;

const OrderRow = memo(function OrderRow({ item, onOpen }: { item: Order; onOpen: (id: number) => void }) {
  const { t, i18n } = useTranslation();
  const colors = useThemeColors();
  const status = ORDER_STATUS[item.status];
  const statusLabel = status ? t(status.key) : item.status;
  const total = money(item.total, item.currency, i18n.language);
  const when = timeAgo(item.created_at, t, i18n.language);
  const name = item.customer_name || item.customer_phone || t("inbUnknownContact");
  const meta = metaLine([`#${item.order_number}`, item.channel_type ? channelLabel(item.channel_type, t) : null, when]);

  return (
    <AnimatedPressable
      onPress={() => onOpen(item.id)}
      accessibilityRole="button"
      accessibilityLabel={[`#${item.order_number}`, name, total, statusLabel, when].join(", ")}
      className="flex-row items-center gap-3 px-1 py-3"
    >
      <View className="flex-1 gap-1">
        <View className="flex-row items-center gap-1.5">
          <Text className="flex-shrink font-sans-semibold text-[15.5px] text-ink">
            {name}
          </Text>
          {item.source === "ai" ? <Bot size={14} strokeWidth={1.9} color={colors.brand} accessibilityLabel={t("ordByAi")} /> : null}
        </View>
        <Text className="font-sans text-[13px] text-muted">
          {meta}
        </Text>
      </View>
      <View className="items-end gap-1.5">
        <Text className="font-sans-semibold text-[15px] text-ink">{total}</Text>
        <Pill label={statusLabel} tone={status?.tone} />
      </View>
    </AnimatedPressable>
  );
});

function Separator() {
  return <View className="h-px bg-divider" />;
}

const Kpis = memo(function Kpis({ summary }: { summary: OrderSummary | null }) {
  const { t, i18n } = useTranslation();
  if (!summary) {
    return (
      <View className="flex-row gap-2 pb-3">
        {[0, 1, 2].map((i) => (
          <SkeletonBox key={i} className="h-[62px] flex-1 rounded-card" />
        ))}
      </View>
    );
  }
  const cells = [
    { label: t("ordKpiMonth"), amount: summary.month_orders, format: (n: number) => formatNumber(n, i18n.language) },
    {
      label: t("ordKpiRevenue"),
      amount: summary.month_revenue,
      format: (n: number) => money(n, summary.currency, i18n.language, 0),
    },
    { label: t("ordKpiAi"), amount: summary.ai_share, format: (n: number) => formatPercent(n, i18n.language) },
  ];
  return (
    <View className="flex-row gap-2 pb-3">
      {cells.map((cell) => (
        <GlassSurface key={cell.label} variant="card" className="flex-1 gap-0.5 px-3 py-2.5">
          <RollingNumber value={cell.amount} format={cell.format} style={{ fontVariant: ["tabular-nums"] }} className="font-sans-bold text-[17px] text-ink" />
          <Text className="font-sans text-[12px] leading-[16px] text-muted">
            {cell.label}
          </Text>
        </GlassSurface>
      ))}
    </View>
  );
});

export function OrdersScreen({ initialStatus }: { initialStatus?: OrderStatus }) {
  const onDockScroll = useDockScroll();
  const dockInsets = useSafeAreaInsets();
  const { t } = useTranslation();
  const colors = useThemeColors();
  const isRtl = useIsRtl();
  const locked = usePlanLocked();
  const [status, setStatus] = useState<Filter>(initialStatus ?? "all");
  const [searchText, setSearchText] = useState("");

  useEffect(() => {
    if (initialStatus) setStatus(initialStatus);
  }, [initialStatus]);

  const search = useDebounced(searchText);

  const query = useWorkspaceInfinite<OrderPage>(
    ["orders", { status, search }],
    (cursor) => ordersApi.list({ status, search }, cursor),
    { enabled: !locked, keepPrevious: true },
  );
  const { pulling, onRefresh } = usePullRefresh(query.refetch);
  const summary = query.data?.pages[0]?.summary ?? null;
  const filterDim = useFilterDim(query.isPlaceholderData);
  const swapping = useSwapSkeleton(query.isPlaceholderData);
  const items = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);

  const chips = useMemo<FilterChip<Filter>[]>(() => {
    const counts = summary?.status_counts ?? {};
    const all = Object.values(counts).reduce((sum, n) => sum + n, 0);
    return [
      { key: "all", label: t("inbFolderAll"), count: summary ? all : undefined },
      ...ORDER_STATUSES.map((key) => ({ key, label: t(ORDER_STATUS[key].key), count: summary ? (counts[key] ?? 0) : undefined })),
    ];
  }, [summary, t]);

  const open = useCallback((id: number) => router.push(`/orders/${id}` as Href), []);
  const renderItem = useCallback(({ item }: { item: Order }) => <OrderRow item={item} onOpen={open} />, [open]);
  const onEnd = useCallback(() => {
    if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
  }, [query]);
  const refresh = useCallback(() => void query.refetch(), [query]);
  const filtered = status !== "all" || search.length > 0;

  return (
    <SafeAreaView edges={["top", "left", "right"]} className="flex-1 bg-page">
      <View className="w-full flex-1 px-5">
        <Text accessibilityRole="header" className="pt-2 pb-3 font-sans-bold text-[24px] text-ink">
          {t("tabOrders")}
        </Text>

        <PlanGate>
          <GlassSurface variant="card" radius={22} className="mb-3 h-11 flex-row items-center gap-2 px-3.5">
            <Search size={17} strokeWidth={1.9} color={colors.faint} />
            <TextInput
              value={searchText}
              onChangeText={setSearchText}
              placeholder={t("ordSearchHint")}
              placeholderTextColor={colors.placeholder}
              returnKeyType="search"
              autoCorrect={false}
              accessibilityLabel={t("ordSearchHint")}
              style={rtlInputStyle(isRtl)}
              className="flex-1 font-sans text-[15px] text-ink"
            />
            {searchText ? (
              <AnimatedPressable onPress={() => setSearchText("")} accessibilityRole="button" accessibilityLabel={t("inbClearSearch")} hitSlop={8}>
                <X size={16} strokeWidth={2} color={colors.faint} />
              </AnimatedPressable>
            ) : null}
          </GlassSurface>

          {query.isError && !query.data ? null : <Kpis summary={summary} />}

          <View className="pb-1">
            <FilterChips chips={chips} value={status} onChange={setStatus} maxVisible={3} />
            <TopProgressBar visible={query.isPlaceholderData} />
          </View>

          {query.data && !swapping ? (
            <Animated.FlatList
              data={items}
              keyExtractor={(o) => String(o.id)}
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
                filtered ? <EmptyState title={t("ordNoMatches")} /> : <EmptyState title={t("ordersEmptyTitle")} body={t("ordersEmptySubtitle")} />
              }
              ListFooterComponent={query.isFetchingNextPage ? <ListFooterSkeleton avatar={false} /> : undefined}
            />
          ) : query.isError ? (
            <ErrorState onRetry={refresh} />
          ) : (
            <View className="pt-2">
              <OrderListSkeleton rows={7} />
            </View>
          )}
        </PlanGate>
      </View>
    </SafeAreaView>
  );
}
