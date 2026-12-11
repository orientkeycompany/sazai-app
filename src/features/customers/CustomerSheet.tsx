import { router, type Href } from "expo-router";
import { Mail, Phone } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Linking, ScrollView, Text, View } from "react-native";

import { AppSheet } from "@/components/ui/AppSheet";
import { SkeletonList } from "@/components/ui/Skeleton";
import { timeAgo } from "@/core/utils/time";
import { contactsApi, ordersApi } from "@/data/api/crmApi";
import { useWorkspaceMutation, useWorkspaceQuery } from "@/data/query/workspaceQuery";
import { channelLabel, ContactAvatar } from "@/features/inbox/channels";
import { useThemeColors } from "@/features/settings/theme";
import { ErrorState, ListRow, Pill, RowGroup, SectionLabel, ToggleRow } from "@/features/settings/ui";

function money(value: number, currency: string, locale: string): string {
  try {
    return new Intl.NumberFormat(locale, { style: "currency", currency: currency || "USD", maximumFractionDigits: 2 }).format(value);
  } catch {
    return `${currency} ${value}`;
  }
}

/** Customer profile from a chat: contact info, tags, opt-out, recent orders and other chats. */
export function CustomerSheet({
  contactId,
  currentConversationId,
  onClose,
}: {
  contactId: string | null;
  currentConversationId?: string;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const colors = useThemeColors();
  const id = contactId ?? "";
  const contact = useWorkspaceQuery(["contact", id], () => contactsApi.show(id), { enabled: Boolean(contactId), staleTime: 60_000 });
  const lookup = contact.data?.phone || contact.data?.full_name || "";
  const orders = useWorkspaceQuery(["contact-orders", id, lookup], () => ordersApi.list({ search: lookup }), {
    enabled: Boolean(contactId && lookup),
    staleTime: 60_000,
  });
  const optOut = useWorkspaceMutation({
    mutationFn: () => contactsApi.toggleOptOut(id),
    invalidate: ["contact", "contacts"],
    success: t("custOptOutSaved"),
  });

  const go = (href: string) => {
    onClose();
    router.push(href as Href);
  };

  const data = contact.data;
  // Search can match other customers with the same name; keep this contact's orders only.
  const myOrders = (orders.data?.items ?? []).filter((o) => !o.contact_id || o.contact_id === id).slice(0, 5);
  const optedOut = optOut.data?.opted_out ?? data?.opted_out ?? false;

  return (
    <AppSheet visible={contactId !== null} title={t("custTitle")} onClose={onClose}>
      <ScrollView contentContainerClassName="gap-3 px-5 pt-4 pb-6">
        {data ? (
          <>
            <View className="items-center gap-2 pb-1">
              <ContactAvatar name={data.full_name || data.phone || "?"} size={64} />
              <Text className="text-center font-sans-bold text-[19px] text-ink">{data.full_name || data.phone}</Text>
              {data.company ? <Text className="font-sans text-[13.5px] text-muted">{data.company}</Text> : null}
              <View className="flex-row flex-wrap justify-center gap-1.5">
                {data.channels.map((c) => (
                  <Pill key={c} label={channelLabel(c, t)} tone="info" />
                ))}
                {data.tags.map((tag) => (
                  <Pill key={tag} label={tag} />
                ))}
              </View>
            </View>

            <RowGroup>
              {data.phone ? (
                <ListRow
                  icon={<Phone size={19} strokeWidth={1.75} color={colors.text2} />}
                  title={data.phone}
                  subtitle={t("custPhone")}
                  onPress={() => void Linking.openURL(`tel:${data.phone}`)}
                />
              ) : null}
              {data.email ? (
                <ListRow
                  icon={<Mail size={19} strokeWidth={1.75} color={colors.text2} />}
                  title={data.email}
                  subtitle={t("custEmail")}
                  onPress={() => void Linking.openURL(`mailto:${data.email}`)}
                />
              ) : null}
              <ListRow title={t("custStats", { chats: data.conversations_count, messages: data.messages_count })} />
            </RowGroup>

            <RowGroup>
              <ToggleRow
                title={t("custOptOut")}
                subtitle={t("custOptOutSub")}
                value={optedOut}
                disabled={optOut.isPending}
                onChange={() => optOut.mutate()}
              />
            </RowGroup>

            {data.notes ? (
              <>
                <SectionLabel text={t("custNotes")} />
                <Text className="px-1 font-sans text-[14px] leading-[21px] text-text2">{data.notes}</Text>
              </>
            ) : null}

            <SectionLabel text={t("custOrders")} />
            {orders.isPending && lookup ? (
              <SkeletonList rows={2} avatar={false} />
            ) : myOrders.length === 0 ? (
              <Text className="px-1 font-sans text-[13.5px] text-muted">{t("custNoOrders")}</Text>
            ) : (
              <RowGroup>
                {myOrders.map((o) => (
                  <ListRow
                    key={o.id}
                    title={`#${o.order_number} · ${money(o.total, o.currency, i18n.language)}`}
                    subtitle={timeAgo(o.created_at, t, i18n.language)}
                    trailing={<Pill label={o.status} />}
                    chevron
                    onPress={() => go(`/orders/${o.id}`)}
                  />
                ))}
              </RowGroup>
            )}

            {data.conversations.filter((c) => c.id !== currentConversationId).length > 0 ? (
              <>
                <SectionLabel text={t("custOtherChats")} />
                <RowGroup>
                  {data.conversations
                    .filter((c) => c.id !== currentConversationId)
                    .map((c) => (
                      <ListRow
                        key={c.id}
                        title={channelLabel(c.channel, t)}
                        subtitle={c.last_message ?? undefined}
                        trailing={<Text className="font-sans text-[12px] text-faint">{timeAgo(c.last_message_at ?? null, t, i18n.language)}</Text>}
                        chevron
                        onPress={() => go(`/chat/${c.id}`)}
                      />
                    ))}
                </RowGroup>
              </>
            ) : null}
          </>
        ) : contact.isError ? (
          <ErrorState onRetry={() => void contact.refetch()} />
        ) : (
          <SkeletonList rows={4} />
        )}
      </ScrollView>
    </AppSheet>
  );
}
