import type { TFunction } from "i18next";
import * as Sharing from "expo-sharing";
import { Download } from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, RefreshControl, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { RollingNumber } from "@/components/ui/RollingNumber";
import { PlanGate } from "@/components/app/PlanGate";
import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { FilterChips } from "@/components/ui/FilterChips";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { SkeletonBox } from "@/components/ui/Skeleton";
import { TopProgressBar } from "@/components/ui/TopProgressBar";
import { useFilterDim, usePullRefresh, useSwapSkeleton } from "@/core/ui/filterLoading";
import { cn } from "@/core/utils/cn";
import { formatNumber, isolateLtr, money } from "@/core/utils/money";
import { analyticsApi } from "@/data/api/analyticsApi";
import { ANALYTICS_RANGES, type Analytics, type AnalyticsRange } from "@/data/models/analytics";
import { useWorkspaceMutation, useWorkspaceQuery } from "@/data/query/workspaceQuery";
import { BarChart, LineChart, ShareBar } from "@/features/analytics/Charts";
import { channelLabel, channelMeta } from "@/features/inbox/channels";
import { usePlanLocked } from "@/features/settings/hooks";
import { useThemeColors } from "@/features/settings/theme";
import { ErrorState, SectionLabel } from "@/features/settings/ui";
import Animated from "react-native-reanimated";
import { dockBottomPadding, useDockScroll } from "@/core/ui/dockScroll";
import { useAppearanceStore } from "@/features/settings/appearanceStore";

const pct = (v: number) => isolateLtr(`${Math.round(v * 10) / 10}%`);

function duration(seconds: number | null, t: TFunction): string {
  if (seconds == null) return "—";
  if (seconds < 60) return t("anSeconds", { count: Math.round(seconds) });
  if (seconds < 3600) return t("anMinutes", { count: Math.round(seconds / 60) });
  return t("anHours", { count: Math.round((seconds / 3600) * 10) / 10 });
}

/** A figure card: numbers (`amount` + `format`) count to their value, text (`value`) renders as is. */
function Kpi({
  label,
  value,
  amount,
  format,
  diff,
}: {
  label: string;
  value?: string;
  amount?: number;
  format?: (n: number) => string;
  diff?: number;
}) {
  // Two cards per row on phones, three on wide screens (tablets, landscape, unfolded).
  const wide = useWindowDimensions().width >= 720;
  return (
    <GlassSurface variant="card" style={{ minWidth: wide ? "31%" : "46%" }} className="flex-1 gap-1 px-3.5 py-3">
      <Text className="font-sans text-[12.5px] text-muted">
        {label}
      </Text>
      {amount !== undefined && format ? (
        <RollingNumber value={amount} format={format} minimumFontScale={0.7} style={{ fontVariant: ["tabular-nums"] }} className="font-sans-bold text-[20px] text-ink" />
      ) : (
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} className="font-sans-bold text-[20px] text-ink">
          {value}
        </Text>
      )}
      {diff !== undefined ? (
        <Text className={cn("font-sans-medium text-[12px]", diff > 0 ? "text-success" : diff < 0 ? "text-danger" : "text-faint")}>
          {diff > 0 ? "+" : ""}
          {pct(diff)}
        </Text>
      ) : null}
    </GlassSurface>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <GlassSurface variant="card" className="gap-3 p-4">
      <Text accessibilityRole="header" className="font-sans-semibold text-[15px] text-ink">
        {title}
      </Text>
      {children}
    </GlassSurface>
  );
}

function Row({ title, sub, value }: { title: string; sub?: string; value: string }) {
  return (
    <View className="flex-row items-center gap-3">
      <View className="flex-1 gap-0.5">
        <Text className="font-sans-medium text-[14px] text-ink">
          {title}
        </Text>
        {sub ? (
          <Text className="font-sans text-[12.5px] text-muted">
            {sub}
          </Text>
        ) : null}
      </View>
      <Text className="font-sans-semibold text-[14px] text-ink">{value}</Text>
    </View>
  );
}

function Report({ data }: { data: Analytics }) {
  const { t, i18n } = useTranslation();
  const colors = useThemeColors();
  // The green accent would draw both lines in near-identical greens: use blue for "resolved" then.
  const resolvedColor = useAppearanceStore((st) => st.accent) === "emerald" ? colors.info : colors.success;
  const count = (n: number) => formatNumber(n, i18n.language);
  const o = data.overview;
  const labels = data.timeline.map((d) => d.date);
  const s = data.sales;

  return (
    <>
      <View className="flex-row flex-wrap gap-2">
        <Kpi label={t("anConversations")} amount={o.totalConversations} format={count} diff={o.totalConversationsDiff} />
        <Kpi label={t("anResolved")} amount={o.resolvedConversations} format={count} diff={o.resolvedConversationsDiff} />
        <Kpi label={t("anResolutionRate")} amount={o.resolutionRatePct} format={pct} diff={o.resolutionRateDiff} />
        <Kpi label={t("anFirstResponse")} value={duration(o.medianFirstResponseSeconds, t)} />
        <Kpi label={t("anAiHandled")} amount={o.aiHandlingRatePct} format={pct} />
        <Kpi label={t("anCsat")} value={data.csat.average != null ? `${data.csat.average}/5` : "—"} />
      </View>

      {labels.length ? (
        <Card title={t("anConversationsOverTime")}>
          <LineChart
            labels={labels}
            summary={t("anChartSummary", { total: o.totalConversations })}
            series={[
              { label: t("anConversations"), color: colors.brand, values: data.timeline.map((d) => d.conversations) },
              { label: t("anResolved"), color: resolvedColor, values: data.timeline.map((d) => d.resolved) },
            ]}
          />
        </Card>
      ) : null}

      {labels.length ? (
        <Card title={t("anMessages")}>
          <BarChart
            labels={labels}
            summary={t("anMessagesSummary", { ai: o.aiMessages, team: o.humanMessages })}
            series={[
              { label: t("anAiReplies"), color: colors.brand, values: data.timeline.map((d) => d.ai_messages) },
              { label: t("anTeamReplies"), color: colors.faint, values: data.timeline.map((d) => d.human_messages) },
            ]}
          />
        </Card>
      ) : null}

      {data.hourly.length ? (
        <Card title={t("anBusyHours")}>
          <BarChart
            labels={data.hourly.map((h) => h.label)}
            summary={t("anBusyHours")}
            series={[{ label: t("anMessages"), color: colors.info, values: data.hourly.map((h) => h.count) }]}
          />
        </Card>
      ) : null}

      <Card title={t("anAi")}>
        <Row title={t("anAiHandledCount")} value={String(data.ai.handledCount)} />
        <Row title={t("anHandoffs")} sub={pct(data.ai.handoffRatePct)} value={String(data.ai.handoffCount)} />
        <ShareBar
          parts={[
            { label: t("anPositive"), value: data.sentiment.positive, color: colors.success },
            { label: t("anNeutral"), value: data.sentiment.neutral, color: colors.faint },
            { label: t("anEscalated"), value: data.sentiment.escalated, color: colors.danger },
          ]}
        />
      </Card>

      {s.hasOrders ? (
        <Card title={t("anSales")}>
          <View className="flex-row flex-wrap gap-2">
            <Kpi label={t("anRevenue")} amount={s.revenue} format={(n) => money(n, s.currency, i18n.language)} diff={s.revenueDiff} />
            <Kpi label={t("anOrders")} amount={s.orders} format={count} diff={s.ordersDiff} />
          </View>
          <Row title={t("anAverageOrder")} value={money(s.averageOrder, s.currency, i18n.language)} />
          <Row title={t("anAiOrders")} value={pct(s.aiOrderSharePct)} />
        </Card>
      ) : null}

      {data.channels.length ? (
        <Card title={t("anChannels")}>
          {data.channels.map((c, i) => (
            <View key={`${c.name}-${i}`} className="flex-row items-center gap-3">
              <View style={{ backgroundColor: channelMeta(c.channel_type === "web_chat" ? "webchat" : c.channel_type).color }} className="h-2.5 w-2.5 rounded-full" />
              <View className="flex-1">
                <Row
                  title={c.name || channelLabel(c.channel_type, t)}
                  sub={t("anChannelSub", { resolved: pct(c.resolution_rate), ai: pct(c.ai_handling_rate) })}
                  value={String(c.conversations_count)}
                />
              </View>
            </View>
          ))}
        </Card>
      ) : null}

      {data.teamPerformance.length ? (
        <Card title={t("anTeam")}>
          {data.teamPerformance.map((a, i) => (
            <Row key={`${a.name}-${i}`} title={a.name} sub={t("anTeamSub", { resolved: a.resolved_count, rate: pct(a.resolution_rate) })} value={String(a.assigned_count)} />
          ))}
        </Card>
      ) : null}

      <Card title={t("anCustomers")}>
        <Row title={t("anNewContacts")} value={String(data.customers.newContacts)} />
        <Row title={t("anReturning")} value={String(data.customers.returningContacts)} />
      </Card>
    </>
  );
}

function Skeleton() {
  return (
    <View className="gap-3">
      <View className="flex-row flex-wrap gap-2">
        {[0, 1, 2, 3].map((i) => (
          <SkeletonBox key={i} className="h-[84px] min-w-[46%] flex-1 rounded-card" />
        ))}
      </View>
      <SkeletonBox className="h-[220px] rounded-card" />
      <SkeletonBox className="h-[220px] rounded-card" />
    </View>
  );
}

export function AnalyticsScreen() {
  const onDockScroll = useDockScroll();
  const dockInsets = useSafeAreaInsets();
  const { t } = useTranslation();
  const colors = useThemeColors();
  const locked = usePlanLocked();
  const [range, setRange] = useState<AnalyticsRange>("7d");
  const query = useWorkspaceQuery(["analytics", range], () => analyticsApi.metrics(range), { enabled: !locked, keepPrevious: true });
  const filterDim = useFilterDim(query.isPlaceholderData);
  const swapping = useSwapSkeleton(query.isPlaceholderData);
  const { pulling, onRefresh } = usePullRefresh(query.refetch);
  const exportCsv = useWorkspaceMutation({
    mutationFn: () => analyticsApi.exportCsv(range),
    onSuccess: (uri) =>
      void Sharing.isAvailableAsync().then((ok) => (ok ? Sharing.shareAsync(uri, { mimeType: "text/csv", UTI: "public.comma-separated-values-text" }) : undefined)),
  });

  return (
    <SafeAreaView edges={["top", "left", "right"]} className="flex-1 bg-page">
      <View className="w-full flex-row items-center gap-3 px-5 pt-4 pb-3">
        <Text accessibilityRole="header" className="flex-1 font-sans-bold text-[24px] text-ink">
          {t("tabAnalytics")}
        </Text>
        {!locked ? (
          <AnimatedPressable
            onPress={() => exportCsv.mutate()}
            disabled={exportCsv.isPending}
            accessibilityRole="button"
            accessibilityLabel={t("anExport")}
            className="h-10 w-10 items-center justify-center rounded-[12px] border border-border bg-surface"
          >
            {exportCsv.isPending ? <ActivityIndicator color={colors.brand} /> : <Download size={18} strokeWidth={1.9} color={colors.text2} />}
          </AnimatedPressable>
        ) : null}
      </View>
      <Animated.ScrollView
        onScroll={onDockScroll}
        scrollEventThrottle={16}
        style={{ flex: 1 }}
        contentContainerStyle={{ width: "100%", gap: 16, paddingHorizontal: 20, paddingTop: 0, paddingBottom: dockBottomPadding(dockInsets.bottom) }}
        refreshControl={<RefreshControl refreshing={pulling} onRefresh={onRefresh} tintColor={colors.brand} colors={[colors.brand]} />}
      >
        <PlanGate>
          <View className="pb-1">
            <FilterChips chips={ANALYTICS_RANGES.map((r) => ({ key: r, label: t(`anRange_${r}`) }))} value={range} onChange={setRange} />
            <TopProgressBar visible={query.isPlaceholderData} />
          </View>
          {query.data && !swapping ? (
            <>
              {query.data.dates.start ? (
                <SectionLabel text={query.data.dates.start === query.data.dates.end ? query.data.dates.start : `${query.data.dates.start} – ${query.data.dates.end}`} />
              ) : null}
              <Animated.View style={filterDim} className="gap-4">
                <Report data={query.data} />
              </Animated.View>
            </>
          ) : query.isError ? (
            <ErrorState onRetry={() => void query.refetch()} />
          ) : (
            <Skeleton />
          )}
        </PlanGate>
      </Animated.ScrollView>
    </SafeAreaView>
  );
}
