import { useQueryClient } from "@tanstack/react-query";
import { router, type Href } from "expo-router";
import { MapPin, MessageCircle, Phone, StickyNote } from "lucide-react-native";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { Linking, ScrollView, Text, View } from "react-native";

import { PlanGate } from "@/components/app/PlanGate";
import { AppSheet } from "@/components/ui/AppSheet";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { SazButton } from "@/components/ui/SazButton";
import { SkeletonList } from "@/components/ui/Skeleton";
import { useBlockBackNavigation } from "@/core/navigation/useBlockBackNavigation";
import { confirmNative } from "@/core/ui/confirm";
import { money } from "@/core/utils/money";
import { timeAgo } from "@/core/utils/time";
import { ordersApi } from "@/data/api/crmApi";
import { ORDER_STATUSES, type OrderStatus } from "@/data/models/commerce";
import type { Order } from "@/data/models/crm";
import { useWorkspaceId, useWorkspaceMutation, useWorkspaceQuery, workspaceKey } from "@/data/query/workspaceQuery";
import { channelLabel } from "@/features/inbox/channels";
import { ORDER_STATUS } from "@/features/orders/orderStatus";
import { usePlanLocked } from "@/features/settings/hooks";
import { useThemeColors } from "@/features/settings/theme";
import { ICON, ListRow, Pill, QueryBoundary, RowGroup, SectionLabel, SettingsPage } from "@/features/settings/ui";

const isStatus = (s: string): s is OrderStatus => (ORDER_STATUSES as readonly string[]).includes(s);

function DetailSkeleton() {
  return (
    <View className="gap-3">
      <SkeletonList rows={1} avatar={false} />
      <SkeletonList rows={3} />
      <SkeletonList rows={2} avatar={false} />
    </View>
  );
}

function OrderBody({ order, onChangeStatus }: { order: Order; onChangeStatus: () => void }) {
  const { t, i18n } = useTranslation();
  const colors = useThemeColors();
  const fmt = (n: number) => money(n, order.currency, i18n.language);
  const status = ORDER_STATUS[order.status];
  const address = [order.delivery_address, order.city].filter(Boolean).join(", ");
  const timeline = (
    [
      ["created_at", "ordPlaced"],
      ["confirmed_at", "statusConfirmed"],
      ["shipped_at", "statusShipped"],
      ["delivered_at", "statusDelivered"],
      ["cancelled_at", "statusCancelled"],
    ] as const
  ).filter(([key]) => order[key]);

  return (
    <>
      <GlassSurface variant="card" className="gap-3 p-4">
        <View className="flex-row items-center gap-2">
          <Pill label={status ? t(status.key) : order.status} tone={status?.tone} />
          <Text className="flex-1 text-end font-sans text-[13px] text-muted">
            {[order.channel_type ? channelLabel(order.channel_type, t) : null, order.source === "ai" ? t("ordByAi") : null]
              .filter(Boolean)
              .join(" · ")}
          </Text>
        </View>
        <Text className="font-sans-bold text-[26px] text-ink">{fmt(order.total)}</Text>
        {order.allowed_transitions.length > 0 ? <SazButton label={t("ordUpdateStatus")} onPress={onChangeStatus} /> : null}
      </GlassSurface>

      {order.external_sync_error ? (
        <GlassSurface variant="card" className="gap-1 p-4">
          <Text className="font-sans-semibold text-[14px] text-danger">{t("ordSyncFailed")}</Text>
          <Text className="font-sans text-[13px] leading-[19px] text-text2">{order.external_sync_error}</Text>
        </GlassSurface>
      ) : null}

      <SectionLabel text={t("ordCustomer")} />
      <RowGroup>
        <ListRow title={order.customer_name || t("inbUnknownContact")} />
        {order.customer_phone ? (
          <ListRow
            title={order.customer_phone}
            subtitle={t("custPhone")}
            icon={<Phone {...ICON} color={colors.text2} />}
            onPress={() => void Linking.openURL(`tel:${order.customer_phone}`)}
          />
        ) : null}
        {address ? <ListRow title={address} icon={<MapPin {...ICON} color={colors.text2} />} /> : null}
        {order.notes ? <ListRow title={order.notes} icon={<StickyNote {...ICON} color={colors.text2} />} /> : null}
        {order.conversation_id ? (
          <ListRow
            title={t("ordOpenChat")}
            icon={<MessageCircle {...ICON} color={colors.brand} />}
            chevron
            onPress={() => router.push(`/chat/${order.conversation_id}` as Href)}
          />
        ) : null}
      </RowGroup>

      <SectionLabel text={t("ordItems")} />
      <RowGroup>
        {order.items.map((item) => (
          <ListRow
            key={item.id}
            title={item.name}
            subtitle={`${item.quantity} × ${fmt(item.unit_price)}${item.sku ? ` · ${item.sku}` : ""}`}
            trailing={<Text className="font-sans-semibold text-[14.5px] text-ink">{fmt(item.line_total)}</Text>}
          />
        ))}
        <ListRow title={t("ordSubtotal")} trailing={<Text className="font-sans text-[14.5px] text-text2">{fmt(order.subtotal)}</Text>} />
        <ListRow title={t("ordDelivery")} trailing={<Text className="font-sans text-[14.5px] text-text2">{fmt(order.delivery_fee)}</Text>} />
        <ListRow title={t("ordTotal")} trailing={<Text className="font-sans-bold text-[15px] text-ink">{fmt(order.total)}</Text>} />
      </RowGroup>

      {timeline.length > 0 ? (
        <>
          <SectionLabel text={t("ordTimeline")} />
          <RowGroup>
            {timeline.map(([key, label]) => (
              <ListRow
                key={key}
                title={t(label)}
                trailing={<Text className="font-sans text-[13px] text-muted">{timeAgo(order[key], t, i18n.language)}</Text>}
              />
            ))}
          </RowGroup>
        </>
      ) : null}
    </>
  );
}

export function OrderDetailScreen({ id }: { id: string }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const workspaceId = useWorkspaceId();
  const locked = usePlanLocked();
  const [picking, setPicking] = useState(false);
  const query = useWorkspaceQuery(["order", id], () => ordersApi.show(id), { staleTime: 30_000, enabled: !locked });

  const update = useWorkspaceMutation({
    mutationFn: (status: OrderStatus) => ordersApi.updateStatus(id, status),
    invalidate: ["orders", "badges", "dashboard", "contact-orders"],
    success: t("ordStatusSaved"),
    onSuccess: (order) => queryClient.setQueryData(workspaceKey(workspaceId, "order", id), order),
  });
  useBlockBackNavigation(update.isPending);

  const choose = useCallback(
    async (status: OrderStatus) => {
      // Confirm while the sheet is still up; closing it first races the native alert.
      if (status === "cancelled") {
        const ok = await confirmNative({
          title: t("ordCancelTitle"),
          message: t("ordCancelBody"),
          confirmLabel: t("ordCancelConfirm"),
          destructive: true,
        });
        if (!ok) return;
      }
      setPicking(false);
      update.mutate(status);
    },
    [t, update],
  );

  const order = query.data;
  const transitions = (order?.allowed_transitions ?? []).filter(isStatus);

  return (
    <SettingsPage title={order ? `#${order.order_number}` : t("ordTitle")} fallback="/(app)/(tabs)/orders">
      <PlanGate>
        <QueryBoundary query={query} skeleton={<DetailSkeleton />}>
          {(data) => <OrderBody order={data} onChangeStatus={() => setPicking(true)} />}
        </QueryBoundary>
      </PlanGate>

      <AppSheet visible={picking} title={t("ordUpdateStatus")} size="compact" onClose={() => setPicking(false)}>
        <ScrollView contentContainerClassName="gap-2 px-5 pt-2 pb-6">
          {transitions.map((status) => (
            <SazButton
              key={status}
              variant={status === "cancelled" ? "outline" : "primary"}
              label={t(ORDER_STATUS[status].key)}
              loading={update.isPending && update.variables === status}
              disabled={update.isPending}
              onPress={() => void choose(status)}
            />
          ))}
        </ScrollView>
      </AppSheet>
    </SettingsPage>
  );
}
