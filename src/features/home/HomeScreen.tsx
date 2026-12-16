import { useQuery } from "@tanstack/react-query";
import { router, type Href } from "expo-router";
import {
  Bot,
  CheckCircle2,
  CircleDollarSign,
  FlaskConical,
  ListChecks,
  Megaphone,
  MessageCircle,
  PackageOpen,
  PackagePlus,
  ShoppingBag,
  TrendingDown,
  TrendingUp,
  Trophy,
  Users,
  type LucideIcon,
} from "lucide-react-native";
import { memo, useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { RefreshControl, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  FadeInRight,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";

import { CurvedHeader } from "@/components/app/CurvedHeader";
import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { AppEmptyState } from "@/components/ui/AppEmptyState";
import { dockBottomPadding, useDockScroll } from "@/core/ui/dockScroll";
import { useThemeColors } from "@/features/settings/theme";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { SazButton } from "@/components/ui/SazButton";
import { SkeletonBox } from "@/components/ui/Skeleton";
import { StaggeredItem } from "@/components/ui/StaggeredItem";
import { easeOut } from "@/core/motion/motion";
import { cn } from "@/core/utils/cn";
import { money } from "@/core/utils/money";
import { dashboardApi } from "@/data/api/dashboardApi";
import type { Dashboard } from "@/data/models/dashboard";
import { ORDER_STATUS } from "@/features/orders/orderStatus";
import { DirChevron, Pill, useIsRtl } from "@/features/settings/ui";
import { useSessionStore } from "@/state/sessionStore";

const MAX_WIDTH = 1080;
const GAP = 12;
const PAGE_PADDING = 20;
const ICON = { size: 18, strokeWidth: 1.75 } as const;

const go = (href: string) => () => router.push(href as Href);

const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

/** Responsive column count from the usable width. */
function useLayout() {
  const { width } = useWindowDimensions();
  const content = Math.min(width, MAX_WIDTH) - PAGE_PADDING * 2;
  const statCols = width >= 720 ? 4 : 2;
  const sectionCols = width >= 720 ? 2 : 1;
  const basis = (cols: number) => Math.floor((content - GAP * (cols - 1)) / cols);
  return {
    statBasis: basis(statCols),
    sectionBasis: basis(sectionCols),
  };
}

/** Counts up to `value` with an ease-out curve; plain text when motion is reduced. */
function CountUp({ value, format }: { value: number; format: (n: number) => string }) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(reduced ? value : 0);

  useEffect(() => {
    if (reduced) {
      setShown(value);
      return;
    }
    const start = Date.now();
    let frame = 0;
    const tick = () => {
      const p = Math.min(1, (Date.now() - start) / 700);
      setShown(value * (1 - Math.pow(1 - p, 3)));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, reduced]);

  return <>{format(Math.round(shown))}</>;
}

const StatCard = memo(function StatCard({
  label,
  value,
  format,
  sub,
  delta,
  Icon,
  basis,
  onPress,
}: {
  label: string;
  value: number;
  format: (n: number) => string;
  sub?: string;
  delta?: number;
  Icon: LucideIcon;
  basis: number;
  onPress?: () => void;
}) {
  const colors = useThemeColors();
  const body = (
    <GlassSurface variant="card" className="min-h-[132px] flex-1 justify-between gap-2 p-4">
      <View className="flex-row items-center justify-between gap-2">
        <Text numberOfLines={2} className="flex-1 font-sans-medium text-[13px] text-muted">
          {label}
        </Text>
        <Icon {...ICON} color={colors.brand} />
      </View>
      <Text
        style={{ fontVariant: ["tabular-nums"] }}
        numberOfLines={1}
        adjustsFontSizeToFit
        className="font-num-semibold text-[26px] text-ink"
      >
        <CountUp value={value} format={format} />
      </Text>
      <View className="flex-row items-center gap-1">
        {delta != null && delta !== 0 ? (
          delta > 0 ? (
            <TrendingUp size={14} strokeWidth={2} color={colors.success} />
          ) : (
            <TrendingDown size={14} strokeWidth={2} color={colors.danger} />
          )
        ) : null}
        <Text
          numberOfLines={2}
          className={cn(
            "flex-1 font-sans text-[12.5px]",
            delta == null || delta === 0 ? "text-muted" : delta > 0 ? "text-success" : "text-danger",
          )}
        >
          {sub}
        </Text>
      </View>
    </GlassSurface>
  );
  return (
    <View style={{ width: basis }}>
      {onPress ? (
        <AnimatedPressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={label}
          className="flex-1"
        >
          {body}
        </AnimatedPressable>
      ) : (
        body
      )}
    </View>
  );
});

function Section({
  title,
  Icon,
  action,
  onAction,
  basis,
  index,
  children,
}: {
  title: string;
  Icon: LucideIcon;
  action?: string;
  onAction?: () => void;
  basis: number;
  index: number;
  children: ReactNode;
}) {
  const colors = useThemeColors();
  return (
    <StaggeredItem index={index} style={{ width: basis }}>
      <View className="mb-2 flex-row items-center justify-between px-1">
        <View className="flex-row items-center gap-2">
          <Icon {...ICON} color={colors.text2} />
          <Text accessibilityRole="header" className="font-sans-semibold text-[16px] text-ink">
            {title}
          </Text>
        </View>
        {action ? (
          <AnimatedPressable
            onPress={onAction}
            accessibilityRole="button"
            className="min-h-[40px] flex-row items-center gap-0.5"
          >
            <Text className="font-sans-semibold text-[13.5px] text-brand-dark">{action}</Text>
            <DirChevron size={15} color={colors["brand-dark"]} />
          </AnimatedPressable>
        ) : null}
      </View>
      <GlassSurface variant="card" className="divide-y divide-divider">
        {children}
      </GlassSurface>
    </StaggeredItem>
  );
}

function Row({
  title,
  subtitle,
  trailing,
  onPress,
  index = 0,
}: {
  title: string;
  subtitle?: string;
  trailing?: ReactNode;
  onPress?: () => void;
  index?: number;
}) {
  const isRtl = useIsRtl();
  const body = (
    <Animated.View
      entering={FadeInRight.delay(120 + index * 60)
        .duration(320)
        .withInitialValues({ transform: [{ translateX: isRtl ? -14 : 14 }], opacity: 0 })}
      className="min-h-[56px] flex-row items-center gap-3 p-4"
    >
      <View className="flex-1 gap-0.5">
        <Text numberOfLines={2} className="font-sans-semibold text-[15px] text-ink">
          {title}
        </Text>
        {subtitle ? (
          <Text numberOfLines={2} className="font-sans text-[13px] text-muted">
            {subtitle}
          </Text>
        ) : null}
      </View>
      <View className="shrink-0">{trailing}</View>
      {onPress ? <DirChevron /> : null}
    </Animated.View>
  );
  return onPress ? (
    <AnimatedPressable onPress={onPress} accessibilityRole="button" accessibilityLabel={title}>
      {body}
    </AnimatedPressable>
  ) : (
    body
  );
}

function CreditBar({ pct }: { pct: number }) {
  const isRtl = useIsRtl();
  const scale = useSharedValue(0);
  useEffect(() => {
    scale.value = withDelay(250, withTiming(pct / 100, { duration: 800, easing: easeOut }));
  }, [pct, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleX: scale.value }] }));
  return (
    <View className="h-2.5 overflow-hidden rounded-full bg-field">
      <Animated.View
        style={[style, { transformOrigin: isRtl ? "right" : "left" }]}
        className={cn("h-2.5 w-full rounded-full", pct >= 100 ? "bg-danger" : "bg-brand")}
      />
    </View>
  );
}

/** The four jobs an owner does most, on the header like Flutter's quick actions. */
const QUICK_ACTIONS: { href: string; label: string; Icon: LucideIcon }[] = [
  { href: "/products?new=1", label: "homeAddProduct", Icon: PackagePlus },
  { href: "/campaigns/create", label: "homeNewCampaign", Icon: Megaphone },
  { href: "/test-ai", label: "navTestAi", Icon: FlaskConical },
  { href: "/contacts", label: "homeCustomers", Icon: Users },
];

function QuickActions() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const { width } = useWindowDimensions();
  const cols = width >= 540 ? 4 : 2;
  const basis = Math.floor((Math.min(width, MAX_WIDTH) - PAGE_PADDING * 2 - 8 * (cols - 1)) / cols);
  return (
    <View className="flex-row flex-wrap gap-2">
      {QUICK_ACTIONS.map(({ href, label, Icon }) => (
        <AnimatedPressable
          key={href}
          onPress={go(href)}
          accessibilityRole="button"
          accessibilityLabel={t(label)}
          style={{ width: basis }}
          className="min-h-[56px] flex-row items-center gap-2 rounded-card border border-border bg-surface px-3 py-2"
        >
          <Icon size={20} strokeWidth={1.75} color={colors.brand} />
          <Text numberOfLines={2} className="min-w-0 flex-1 font-sans-semibold text-[13px] leading-[20px] text-ink">
            {t(label)}
          </Text>
        </AnimatedPressable>
      ))}
    </View>
  );
}

function DashboardSkeleton() {
  const { statBasis, sectionBasis } = useLayout();
  return (
    <View className="gap-3">
      <View className="flex-row flex-wrap gap-3">
        {[0, 1, 2, 3].map((i) => (
          <SkeletonBox key={i} style={{ width: statBasis }} className="h-[116px] rounded-card" />
        ))}
      </View>
      <View className="flex-row flex-wrap gap-3">
        {[0, 1, 2, 3].map((i) => (
          <SkeletonBox key={i} style={{ width: sectionBasis }} className="h-[168px] rounded-card" />
        ))}
      </View>
    </View>
  );
}

function DashboardBody({ data }: { data: Dashboard }) {
  const colors = useThemeColors();
  const { t, i18n } = useTranslation();
  const { statBasis, sectionBasis } = useLayout();
  const today = data.today;
  const nothingWaiting = data.waiting_chats === 0 && data.pending_orders === 0;
  const limit = data.credit_limit ?? 0;
  const pct = limit > 0 ? Math.min(100, Math.round((data.credits_used / limit) * 100)) : 0;
  const fmt = (n: number, currency = data.currency) => money(n, currency, i18n.language, 0);
  const plain = (n: number) => String(n);

  return (
    <>
      <StaggeredItem index={0}>
        <View className="flex-row flex-wrap gap-3">
          <StatCard
            Icon={MessageCircle}
            label={t("newChats")}
            value={today?.new_chats ?? 0}
            format={plain}
            delta={today?.new_chats_delta ?? 0}
            sub={t("vsYesterday", { value: signed(today?.new_chats_delta ?? 0) })}
            basis={statBasis}
            onPress={go("/(app)/(tabs)/inbox")}
          />
          <StatCard
            Icon={ShoppingBag}
            label={t("orders")}
            value={today?.orders ?? 0}
            format={plain}
            sub={
              data.pending_orders > 0
                ? t("awaitingConfirmation", { count: data.pending_orders })
                : t("allConfirmed")
            }
            basis={statBasis}
            onPress={go("/(app)/(tabs)/orders")}
          />
          <StatCard
            Icon={CircleDollarSign}
            label={t("sales")}
            value={today?.sales ?? 0}
            format={(n) => fmt(n)}
            delta={today?.sales_delta ?? 0}
            sub={t("vsYesterday", { value: signed(Math.round(today?.sales_delta ?? 0)) })}
            basis={statBasis}
            onPress={go("/(app)/(tabs)/analytics")}
          />
          <StatCard
            Icon={Bot}
            label={t("aiResolved")}
            value={today?.ai_resolved ?? 0}
            format={plain}
            sub={t("ofTotal", { total: today?.resolved ?? 0 })}
            basis={statBasis}
          />
        </View>
      </StaggeredItem>


      <View className="flex-row flex-wrap items-start gap-3">
        <Section title={t("yourTasks")} Icon={ListChecks} basis={sectionBasis} index={1}>
          {nothingWaiting ? (
            <Row
              title={t("allClear")}
              trailing={<CheckCircle2 size={20} strokeWidth={1.75} color={colors.success} />}
            />
          ) : (
            <>
              {data.waiting_chats > 0 ? (
                <Row
                  title={t("waitingForYou")}
                  subtitle={t("newChats")}
                  trailing={<Pill label={String(data.waiting_chats)} tone="warning" />}
                  onPress={go("/(app)/(tabs)/inbox?filter=waiting")}
                />
              ) : null}
              {data.pending_orders > 0 ? (
                <Row
                  index={1}
                  title={t("awaitingConfirmation", { count: data.pending_orders })}
                  subtitle={t("taskOrdersSub")}
                  trailing={<Pill label={String(data.pending_orders)} tone="warning" />}
                  onPress={go("/(app)/(tabs)/orders?status=pending")}
                />
              ) : null}
            </>
          )}
        </Section>

        <Section title={t("aiRepliesThisMonth")} Icon={Bot} basis={sectionBasis} index={2}>
          <View className="gap-3 p-4">
            <View className="flex-row items-baseline justify-between">
              <Text
                style={{ fontVariant: ["tabular-nums"] }}
                className="font-num-semibold text-[24px] text-ink"
              >
                <CountUp value={data.credits_used} format={plain} />
                <Text className="font-num text-[15px] text-muted"> / {limit > 0 ? limit : "∞"}</Text>
              </Text>
              {limit > 0 ? (
                <Text style={{ fontVariant: ["tabular-nums"] }} className="font-num text-[13px] text-muted">
                  {pct}%
                </Text>
              ) : null}
            </View>
            <CreditBar pct={pct} />
          </View>
        </Section>

        <Section
          title={t("latestOrders")}
          Icon={ShoppingBag}
          action={t("seeAll")}
          onAction={go("/(app)/(tabs)/orders")}
          basis={sectionBasis}
          index={3}
        >
          {data.latest_orders.length === 0 ? (
            <Row title={t("mobileNoRecentOrders")} />
          ) : (
            data.latest_orders.map((order, i) => {
              const status = ORDER_STATUS[order.status];
              return (
                <Row
                  key={order.id}
                  index={i}
                  title={`#${order.number} · ${order.customer}`}
                  subtitle={fmt(order.total, order.currency || data.currency)}
                  trailing={
                    <Pill label={status ? t(status.key) : order.status} tone={status?.tone ?? "neutral"} />
                  }
                  onPress={go(`/orders/${order.id}`)}
                />
              );
            })
          )}
        </Section>

        <Section title={t("bestSellers")} Icon={Trophy} basis={sectionBasis} index={4}>
          {data.top_products.length === 0 ? (
            <Row title={t("mobileNoProductSales")} />
          ) : (
            data.top_products.map((entry, i) => (
              <Row
                key={entry.product.id}
                index={i}
                title={entry.product.name}
                subtitle={t("last7Days")}
                trailing={
                  <Text
                    style={{ fontVariant: ["tabular-nums"] }}
                    className="font-num-semibold text-[14px] text-ink"
                  >
                    {`${entry.units} ${t("sold")}`}
                  </Text>
                }
              />
            ))
          )}
        </Section>

        {data.low_stock.length > 0 ? (
          <Section
            title={t("lowStock")}
            Icon={PackageOpen}
            action={t("navProducts")}
            onAction={go("/products")}
            basis={sectionBasis}
            index={5}
          >
            {data.low_stock.map((product, i) => (
              <Row
                key={product.id}
                index={i}
                title={product.name}
                subtitle={
                  (product.stock_quantity ?? 0) <= 0
                    ? t("outOfStockAiWontSell")
                    : t("onlyLeft", { count: product.stock_quantity ?? 0 })
                }
                trailing={
                  <Pill
                    label={String(product.stock_quantity ?? 0)}
                    tone={(product.stock_quantity ?? 0) <= 0 ? "danger" : "warning"}
                  />
                }
              />
            ))}
          </Section>
        ) : null}
      </View>
    </>
  );
}

export function HomeScreen() {
  const { t } = useTranslation();
  const user = useSessionStore((s) => s.user);
  const insets = useSafeAreaInsets();
  const onScroll = useDockScroll();
  const query = useQuery({
    queryKey: ["dashboard", user?.workspace_id ?? 0],
    queryFn: dashboardApi.get,
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
    enabled: Boolean(user?.workspace_id),
  });

  if (!user) return null;

  return (
    <View className="flex-1 bg-page">
      <Animated.ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: dockBottomPadding(insets.bottom) }}
        onScroll={onScroll}
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} />
        }
      >
        <CurvedHeader>
          <QuickActions />
        </CurvedHeader>
        <View className="mx-auto -mt-3 w-full max-w-[1080px] gap-4 px-5">
          {query.data ? (
            <DashboardBody data={query.data} />
          ) : query.isError ? (
            <AppEmptyState
              compact
              title={t("errorTitle")}
              body={t("genericError")}
              action={<SazButton variant="outline" label={t("retry")} onPress={() => void query.refetch()} />}
            />
          ) : (
            <DashboardSkeleton />
          )}
        </View>
      </Animated.ScrollView>
    </View>
  );
}
