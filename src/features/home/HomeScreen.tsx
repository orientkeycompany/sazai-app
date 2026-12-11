import { useQuery } from "@tanstack/react-query";
import { router, type Href } from "expo-router";
import {
  BookOpen,
  Bot,
  CheckCircle2,
  CircleDollarSign,
  FlaskConical,
  LayoutGrid,
  ListChecks,
  Lock,
  Megaphone,
  MessageCircle,
  Newspaper,
  Package,
  PackageOpen,
  PackagePlus,
  Radio,
  ShoppingBag,
  Sparkles,
  Store,
  Ticket,
  TrendingDown,
  TrendingUp,
  Trophy,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react-native";
import { memo, useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { RefreshControl, ScrollView, Text, useWindowDimensions, View } from "react-native";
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
import { useThemeColors } from "@/features/settings/theme";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { SazButton } from "@/components/ui/SazButton";
import { SkeletonBox } from "@/components/ui/Skeleton";
import { StaggeredItem } from "@/components/ui/StaggeredItem";
import { easeOut } from "@/core/motion/motion";
import { cn } from "@/core/utils/cn";
import { dashboardApi } from "@/data/api/dashboardApi";
import type { Dashboard } from "@/data/models/dashboard";
import { usePlanLocked } from "@/features/settings/hooks";
import { DirChevron, Pill, useIsRtl, type PillTone } from "@/features/settings/ui";
import { useSessionStore } from "@/state/sessionStore";

const MAX_WIDTH = 1080;
const GAP = 12;
const PAGE_PADDING = 20;
const ICON = { size: 18, strokeWidth: 1.75 } as const;

const go = (href: string) => () => router.push(href as Href);

function money(value: number, currency: string, locale: string): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(value);
  } catch {
    return `${currency} ${Math.round(value)}`;
  }
}

const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

const ORDER_STATUS: Record<string, { key: string; tone: PillTone }> = {
  pending: { key: "xStatusPending", tone: "warning" },
  confirmed: { key: "statusConfirmed", tone: "info" },
  shipped: { key: "statusShipped", tone: "info" },
  delivered: { key: "statusDelivered", tone: "success" },
  cancelled: { key: "statusCancelled", tone: "danger" },
};

/** Responsive column count from the usable width. */
function useLayout() {
  const { width } = useWindowDimensions();
  const content = Math.min(width, MAX_WIDTH) - PAGE_PADDING * 2;
  const statCols = width >= 720 ? 4 : 2;
  const sectionCols = width >= 720 ? 2 : 1;
  const shortcutCols = width >= 720 ? 6 : width >= 540 ? 4 : 3;
  const basis = (cols: number) => Math.floor((content - GAP * (cols - 1)) / cols);
  return {
    statBasis: basis(statCols),
    sectionBasis: basis(sectionCols),
    shortcutBasis: Math.floor((content - 8 * (shortcutCols - 1)) / shortcutCols),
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
    <GlassSurface variant="card" className="min-h-[116px] justify-between gap-2 p-4">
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
        <AnimatedPressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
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

/** `paid` modules need an active plan; the screen itself shows the upgrade gate. */
const SHORTCUTS: { href: string; label: string; Icon: LucideIcon; paid: boolean }[] = [
  { href: "/products", label: "navProducts", Icon: Package, paid: true },
  { href: "/contacts", label: "navContacts", Icon: Users, paid: false },
  { href: "/campaigns", label: "navCampaigns", Icon: Megaphone, paid: false },
  { href: "/channels", label: "navChannels", Icon: Radio, paid: true },
  { href: "/ai-settings", label: "navAiSettings", Icon: Sparkles, paid: true },
  { href: "/knowledge", label: "navKnowledge", Icon: BookOpen, paid: false },
  { href: "/test-ai", label: "navTestAi", Icon: FlaskConical, paid: true },
  { href: "/automations", label: "navAutomations", Icon: Zap, paid: true },
  { href: "/posts", label: "navPosts", Icon: Newspaper, paid: true },
  { href: "/tickets", label: "navTickets", Icon: Ticket, paid: true },
  { href: "/stores", label: "navStores", Icon: Store, paid: true },
];

function Shortcuts({ index }: { index: number }) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const locked = usePlanLocked();
  const { shortcutBasis } = useLayout();
  return (
    <StaggeredItem index={index}>
      <View className="mb-2 flex-row items-center gap-2 px-1">
        <LayoutGrid {...ICON} color={colors.text2} />
        <Text accessibilityRole="header" className="font-sans-semibold text-[16px] text-ink">
          {t("navShortcuts")}
        </Text>
      </View>
      <View className="flex-row flex-wrap gap-2">
        {SHORTCUTS.map(({ href, label, Icon, paid }) => (
          <AnimatedPressable
            key={href}
            onPress={go(href)}
            accessibilityRole="button"
            accessibilityLabel={paid && locked ? `${t(label)}, ${t("navNeedsPlan")}` : t(label)}
            style={{ width: shortcutBasis }}
          >
            <GlassSurface variant="card" className="min-h-[84px] items-center justify-center gap-2 px-2 py-3">
              <View className="h-9 w-9 items-center justify-center rounded-xl bg-brand-soft">
                <Icon size={18} strokeWidth={1.75} color={colors.brand} />
              </View>
              <Text numberOfLines={2} className="text-center font-sans-medium text-[12.5px] leading-[16px] text-ink">
                {t(label)}
              </Text>
              {paid && locked ? (
                <View className="absolute end-2 top-2">
                  <Lock size={12} strokeWidth={2} color={colors.faint} />
                </View>
              ) : null}
            </GlassSurface>
          </AnimatedPressable>
        ))}
      </View>
    </StaggeredItem>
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
          style={{
            width: basis,
            shadowColor: "#000000",
            shadowOpacity: 0.14,
            shadowRadius: 16,
            shadowOffset: { width: 0, height: 6 },
            elevation: 4,
          }}
          className="min-h-[52px] flex-row items-center gap-2.5 rounded-card bg-surface px-3 py-3"
        >
          <Icon size={19} strokeWidth={1.8} color={colors.brand} />
          <Text numberOfLines={2} className="flex-1 font-sans-semibold text-[13px] leading-[17px] text-ink">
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
  const fmt = (n: number, currency = data.currency) => money(n, currency, i18n.language);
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

      <Shortcuts index={1} />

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
      <ScrollView
        className="flex-1"
        contentContainerClassName="pb-28"
        refreshControl={
          <RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} />
        }
      >
        <CurvedHeader>
          <QuickActions />
        </CurvedHeader>
        <View className="mx-auto -mt-3 w-full max-w-[1080px] gap-3 px-5">
          {query.data ? (
            <DashboardBody data={query.data} />
          ) : query.isError ? (
            <View className="items-center gap-3 py-10">
              <Text className="font-sans-semibold text-[16px] text-ink">{t("errorTitle")}</Text>
              <Text className="text-center font-sans text-[14px] text-muted">{t("genericError")}</Text>
              <SazButton variant="outline" label={t("retry")} onPress={() => void query.refetch()} />
            </View>
          ) : (
            <DashboardSkeleton />
          )}
        </View>
      </ScrollView>
    </View>
  );
}
