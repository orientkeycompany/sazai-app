import { useQueryClient } from "@tanstack/react-query";
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Linking, Text, View } from "react-native";

import { money } from "@/core/utils/money";
import { isSafeWebUrl } from "@/core/utils/safeUrl";
import { formatDate } from "@/core/utils/time";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { GroupCard } from "@/components/ui/GroupCard";
import { LabeledField } from "@/components/ui/LabeledField";
import { SazButton } from "@/components/ui/SazButton";
import { SkeletonWorkspaceEditForm } from "@/components/ui/Skeleton";
import { useBlockBackNavigation } from "@/core/navigation/useBlockBackNavigation";
import { settingsApi } from "@/data/api/settingsApi";
import type { BillingData } from "@/data/models/settings";
import { Chip } from "@/features/settings/CrudScreen";
import { invoiceStatus } from "@/features/settings/invoiceStatus";
import { billingBlock, planProductId } from "@/features/settings/storeBilling";
import { useStoreBilling } from "@/features/settings/useStoreBilling";
import { settingsKey, useSettingsMutation, useSettingsQuery } from "@/features/settings/hooks";
import {
  ConfirmSheet,
  ListRow,
  Pill,
  QueryBoundary,
  RowGroup,
  SectionLabel,
  SettingsPage,
} from "@/features/settings/ui";
import { useSessionStore } from "@/state/sessionStore";
import { showToast } from "@/state/toastStore";

type Plan = BillingData["plans"][number];
type Usage = NonNullable<NonNullable<BillingData["usage"]>["ai_replies"]>;

const APP_STORE_SUBSCRIPTIONS = "https://apps.apple.com/account/subscriptions";

const CANCEL_REASONS: Record<string, string> = {
  too_expensive: "billReasonExpensive",
  missing_features: "billReasonFeatures",
  not_using: "billReasonUnused",
  switching: "billReasonSwitching",
  temporary: "billReasonTemporary",
  other: "billReasonOther",
};

function InvoiceStatusPill({ status }: { status: string }) {
  const { t } = useTranslation();
  const known = invoiceStatus(status);
  return <Pill label={known ? t(known.key) : status} tone={known?.tone} />;
}

function daysLeft(iso?: string | null): number {
  if (!iso) return 0;
  return Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000));
}

function UsageRow({ label, usage }: { label: string; usage?: Usage | null }) {
  const { t } = useTranslation();
  if (!usage) return null;
  const full = !usage.unlimited && usage.percent >= 100;
  return (
    <View className="gap-1.5 p-4">
      <View className="flex-row items-center justify-between">
        <Text className="font-sans-medium text-[14px] text-ink">{label}</Text>
        <Text style={{ fontVariant: ["tabular-nums"] }} className="font-num text-[13px] text-muted">
          {usage.used} / {usage.unlimited ? "∞" : usage.limit}
        </Text>
      </View>
      <View className="h-2 overflow-hidden rounded-full bg-field">
        <View
          style={{ width: `${usage.unlimited ? 0 : Math.min(100, usage.percent)}%` }}
          className={full ? "h-2 bg-danger" : "h-2 bg-brand"}
        />
      </View>
      {full ? <Text className="font-sans text-[12.5px] text-danger">{t("billLimitReached")}</Text> : null}
    </View>
  );
}

function BillingBody({ data }: { data: BillingData }) {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const workspaceId = useSessionStore((s) => s.user?.workspace_id);
  const [interval, setInterval] = useState(data.current_interval === "year" ? "year" : "month");
  const [planChoice, setPlanChoice] = useState<Plan | null>(null);
  const [packOpen, setPackOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState<string>();
  const [comment, setComment] = useState("");

  const setBilling = (next: BillingData) =>
    queryClient.setQueryData(settingsKey(workspaceId, "billing"), next);
  const store = useStoreBilling(data, setBilling);
  const block = billingBlock(data.billing_provider, store.available);
  const refresh = () => queryClient.invalidateQueries({ queryKey: settingsKey(workspaceId, "billing") });

  const open = async (url: string) => {
    if (!url || !isSafeWebUrl(url)) return;
    await WebBrowser.openBrowserAsync(url);
    void refresh();
  };

  const choose = useSettingsMutation({
    mutationFn: async (plan: Plan) =>
      data.subscribed
        ? { checkout_url: null, billing: await settingsApi.changePlan(plan.key, interval) }
        : await settingsApi.checkout(plan.key, interval),
    onSuccess: async (result, plan) => {
      setPlanChoice(null);
      if (result.checkout_url) {
        await open(result.checkout_url);
      } else {
        if (result.billing) setBilling(result.billing);
        showToast(t("planChosen", { name: plan.name }), { tone: "success" });
      }
    },
  });
  const buyPack = useSettingsMutation({
    mutationFn: () => settingsApi.checkoutCreditPack(data.credit_packs[0]?.key ?? ""),
    onSuccess: async (result) => {
      setPackOpen(false);
      if (result.checkout_url) await open(result.checkout_url);
      else {
        if (result.billing) setBilling(result.billing);
        showToast(t("buyRepliesDone"), { tone: "success" });
      }
    },
  });
  const portal = useSettingsMutation({
    mutationFn: () => settingsApi.portalUrl(),
    onSuccess: (url) => void open(url),
  });
  const cancel = useSettingsMutation({
    mutationFn: () => settingsApi.cancelSubscription(reason, comment.trim() || undefined),
    success: t("billCancelledNotice"),
    onSuccess: (next) => {
      setBilling(next);
      setCancelOpen(false);
    },
  });
  const resume = useSettingsMutation({
    mutationFn: () => settingsApi.resumeSubscription(),
    success: t("billResumedNotice"),
    onSuccess: setBilling,
  });
  const invoice = useSettingsMutation({
    mutationFn: (id: string) => settingsApi.invoiceUrl(id),
    onSuccess: (url) => void open(url),
  });

  const busy = choose.isPending || buyPack.isPending || cancel.isPending || resume.isPending || store.busy;
  useBlockBackNavigation(busy);

  const canManage = data.can_manage_billing;
  const status = data.payment_failed
    ? { label: t("billPaymentProblem"), tone: "danger" as const }
    : data.on_grace_period
      ? { label: t("billEndingSoon"), tone: "warning" as const }
      : data.on_trial
        ? { label: t("billTrialLeft", { days: daysLeft(data.trial_ends_at) }), tone: "info" as const }
        : data.subscribed
          ? { label: t("billActive"), tone: "success" as const }
          : { label: t("billNoSub"), tone: "neutral" as const };
  const currentName = data.plans.find((p) => p.key === data.current_plan)?.name ?? data.current_plan;
  const price = (p: Plan) => (interval === "year" && p.yearly_price != null ? p.yearly_price : p.monthly_price);
  const priceLabel = (p: Plan) =>
    store.priceOf(planProductId(p, interval)) ??
    // Same "19 USD" form as every other amount; whole prices drop the ".00".
    money(Number(price(p)), data.currency, i18n.language, Number.isInteger(Number(price(p))) ? 0 : 2);
  const canBuy = (p: Plan) => !store.available || !!planProductId(p, interval);
  const pack = data.credit_packs[0];
  const packBuyable = !!pack && (!store.available || !!pack.apple_product_id);

  return (
    <>
      <GlassSurface variant="card" className="gap-2 p-4">
        <View className="flex-row items-center justify-between gap-3">
          <Text className="font-sans-bold text-[18px] text-ink">{currentName}</Text>
          <Pill label={status.label} tone={status.tone} />
        </View>
        {data.on_grace_period && data.subscription_ends_at ? (
          <Text className="font-sans text-[13.5px] text-muted">
            {t("billEndsOn", { date: formatDate(data.subscription_ends_at) })}
          </Text>
        ) : null}
        {!canManage ? <Text className="font-sans text-[13.5px] text-muted">{t("billOwnerOnly")}</Text> : null}
      </GlassSurface>

      <GroupCard>
        <UsageRow label={t("aiRepliesThisMonth")} usage={data.usage?.ai_replies} />
        <UsageRow label={t("usageCustomers")} usage={data.usage?.contacts} />
        <UsageRow label={t("usageChannels")} usage={data.usage?.channels} />
        <UsageRow label={t("usageSeats")} usage={data.usage?.seats} />
      </GroupCard>

      <SectionLabel text={t("plansTitle")} />
      {data.yearly_available ? (
        <View className="flex-row gap-2">
          <Chip label={t("billMonthly")} selected={interval === "month"} onPress={() => setInterval("month")} />
          <Chip label={t("billYearly")} selected={interval === "year"} onPress={() => setInterval("year")} />
        </View>
      ) : (
        <Text className="font-sans text-[13.5px] text-muted">{t("plansSub")}</Text>
      )}
      {block ? <Text className="font-sans text-[13.5px] text-muted">{t(block === "apple" ? "billManagedApple" : "billManagedWeb")}</Text> : null}
      {data.plans.map((plan) => {
        const current = plan.key === data.current_plan && data.subscribed;
        return (
          <GlassSurface key={plan.key} variant="card" className="gap-2 p-4">
            <View className="flex-row items-center justify-between gap-2">
              <Text className="font-sans-bold text-[16px] text-ink">{plan.name}</Text>
              {current ? <Pill label={t("planCurrent")} tone="success" /> : plan.is_featured ? <Pill label={t("planRecommended")} tone="info" /> : null}
            </View>
            <Text style={{ fontVariant: ["tabular-nums"] }} className="font-num-semibold text-[20px] text-ink">
              {priceLabel(plan)}
              <Text className="font-sans text-[13px] text-muted">{interval === "year" ? t("billPerYear") : t("perMonth")}</Text>
            </Text>
            <Text className="font-sans text-[13px] leading-[20px] text-muted">
              {[
                t("planReplies", { count: plan.ai_credit_limit }),
                t("planCustomers", { count: plan.max_contacts }),
                t("planChannels", { count: plan.max_channels }),
                t("planSeats", { count: plan.max_seats }),
              ].join(" · ")}
            </Text>
            {canManage && !current && !block && canBuy(plan) ? (
              <SazButton label={t("planChoose", { name: plan.name })} compact onPress={() => setPlanChoice(plan)} />
            ) : null}
          </GlassSurface>
        );
      })}

      {canManage && !block && packBuyable ? (
        <>
          <SectionLabel text={t("buyReplies")} />
          <GlassSurface variant="card" className="gap-2 p-4">
            <Text className="font-sans text-[13.5px] text-muted">{t("buyRepliesSub")}</Text>
            {data.team?.credits_balance ? (
              <Text className="font-sans-medium text-[13.5px] text-ink">{t("extraReplies", { count: data.team.credits_balance })}</Text>
            ) : null}
            <SazButton variant="outline" label={t("buyRepliesAction")} onPress={() => setPackOpen(true)} />
          </GlassSurface>
        </>
      ) : null}

      <SectionLabel text={t("paymentMethod")} />
      <GlassSurface variant="card" className="gap-2 p-4">
        <Text className="font-sans-semibold text-[15px] text-ink">
          {data.payment_method ? `${data.payment_method.brand ?? ""} •••• ${data.payment_method.last4 ?? ""}` : t("paymentNone")}
        </Text>
        <Text className="font-sans text-[13px] text-muted">{t("paymentSecure")}</Text>
        {/* The Stripe portal is an external payment page: keep it out of the App Store build. */}
        {canManage && data.has_billing_account && !store.available ? (
          <SazButton variant="outline" label={t("billManagePayment")} loading={portal.isPending} onPress={() => portal.mutate()} />
        ) : null}
        {store.available ? (
          <SazButton variant="outline" label={t("storeRestore")} loading={store.busy} onPress={store.restore} />
        ) : null}
        {canManage && data.billing_provider === "apple" ? (
          <SazButton variant="outline" label={t("storeManage")} onPress={() => void Linking.openURL(APP_STORE_SUBSCRIPTIONS)} />
        ) : null}
        {canManage && data.subscribed && data.billing_provider !== "apple" ? (
          data.on_grace_period ? (
            <SazButton label={t("billResumeSub")} loading={resume.isPending} onPress={() => resume.mutate()} />
          ) : (
            <SazButton variant="ghost" label={t("billCancelSub")} onPress={() => setCancelOpen(true)} />
          )
        ) : null}
      </GlassSurface>

      <SectionLabel text={t("invoices")} />
      {data.invoices.length === 0 ? (
        <Text className="font-sans text-[13.5px] text-muted">{t("invoicesEmptySub")}</Text>
      ) : (
        <RowGroup>
          {data.invoices.map((inv) => (
            <ListRow
              key={inv.id}
              title={inv.number ?? inv.id}
              subtitle={`${formatDate(inv.date)} · ${inv.total}`}
              trailing={<InvoiceStatusPill status={inv.status} />}
              onPress={() => invoice.mutate(inv.id)}
            />
          ))}
        </RowGroup>
      )}

      <ConfirmSheet
        visible={planChoice !== null}
        title={planChoice ? t("planChoose", { name: planChoice.name }) : ""}
        body={planChoice ? t("planConfirm", { price: priceLabel(planChoice) }) : undefined}
        confirmLabel={planChoice ? t("planChoose", { name: planChoice.name }) : ""}
        loading={choose.isPending || store.busy}
        onConfirm={() => {
          if (!planChoice) return;
          if (!store.available) return choose.mutate(planChoice);
          setPlanChoice(null);
          store.buyPlan(planChoice, interval);
        }}
        onClose={() => setPlanChoice(null)}
      />
      <ConfirmSheet
        visible={packOpen}
        title={t("buyReplies")}
        body={t("buyRepliesConfirm")}
        confirmLabel={t("buyRepliesAction")}
        loading={buyPack.isPending || store.busy}
        onConfirm={() => {
          if (!store.available) return buyPack.mutate();
          setPackOpen(false);
          if (pack) store.buyPack(pack);
        }}
        onClose={() => setPackOpen(false)}
      />
      <ConfirmSheet
        visible={cancelOpen}
        title={t("billCancelTitle")}
        body={t("billCancelSubText")}
        confirmLabel={t("billCancelSub")}
        destructive
        loading={cancel.isPending}
        onConfirm={() => cancel.mutate()}
        onClose={() => setCancelOpen(false)}
      >
        <Text className="font-sans-medium text-[13.5px] text-text2">{t("billCancelReason")}</Text>
        <View className="flex-row flex-wrap gap-2">
          {data.cancel_reasons.map((r) => (
            <Chip key={r} label={CANCEL_REASONS[r] ? t(CANCEL_REASONS[r]) : r} selected={reason === r} onPress={() => setReason(r)} />
          ))}
        </View>
        <LabeledField label={t("billCancelComment")} value={comment} onChangeText={setComment} multiline className="min-h-[72px] pt-2" />
      </ConfirmSheet>
    </>
  );
}

export function BillingScreen() {
  const { t } = useTranslation();
  const query = useSettingsQuery("billing", settingsApi.billing);
  return (
    <SettingsPage title={t("setSubscription")}>
      <QueryBoundary query={query} skeleton={<SkeletonWorkspaceEditForm />}>
        {(data) => <BillingBody data={data} />}
      </QueryBoundary>
    </SettingsPage>
  );
}
