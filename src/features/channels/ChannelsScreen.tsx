import * as WebBrowser from "expo-web-browser";
import { memo, useState } from "react";
import { useTranslation } from "react-i18next";
import { RefreshControl, ScrollView, Text, View } from "react-native";

import { metaLine } from "@/core/utils/bidi";
import { usePullRefresh } from "@/core/ui/filterLoading";
import { PlanGate } from "@/components/app/PlanGate";
import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { SkeletonBox, SkeletonList } from "@/components/ui/Skeleton";
import { channelsApi } from "@/data/api/channelsApi";
import { formatApiError } from "@/data/api/httpClient";
import { oauthSucceeded } from "@/data/api/storesApi";
import type { Channel, ChannelsOverview, OAuthProvider } from "@/data/models/channels";
import { useInvalidate, useWorkspaceQuery } from "@/data/query/workspaceQuery";
import { EmailSheet, ManageChannelSheet, TelegramSheet, WebChatSheet, WhatsAppSheet } from "@/features/channels/ChannelSheets";
import { channelLabel, channelMeta } from "@/features/inbox/channels";
import { matchesSearch, SearchField } from "@/features/crm/ui";
import { usePlanLocked } from "@/features/settings/hooks";
import { ErrorState, Pill, SectionLabel, SettingsPage, type PillTone } from "@/features/settings/ui";
import { showToast } from "@/state/toastStore";

type Provider = "whatsapp" | "instagram" | "messenger" | "telegram" | "webchat" | "email";
type Sheet = "whatsapp" | "telegram" | "webchat" | "email" | null;
const PROVIDERS: Provider[] = ["whatsapp", "instagram", "messenger", "telegram", "webchat", "email"];
const STATUS_TONE: Record<string, PillTone> = { active: "success", error: "danger", pending: "warning" };
const metaType = (type: string) => (type === "web_chat" ? "webchat" : type);

const ChannelIcon = memo(function ChannelIcon({ type }: { type: string }) {
  const { color, Icon } = channelMeta(metaType(type));
  return (
    <View style={{ backgroundColor: color }} className="h-10 w-10 items-center justify-center rounded-xl">
      <Icon size={18} strokeWidth={2} color="#FFFFFF" />
    </View>
  );
});

function Metrics({ data }: { data: ChannelsOverview }) {
  const { t } = useTranslation();
  const cells = [
    { label: t("chMetricConnected"), value: data.channel_limit != null ? `${data.channels_used}/${data.channel_limit}` : String(data.channels_used) },
    { label: t("chMetricMessages"), value: String(data.metrics.total_messages) },
    { label: t("chMetricAiShare"), value: `${data.metrics.ai_share}%` },
  ];
  return (
    <View className="flex-row gap-2">
      {cells.map((c) => (
        <GlassSurface key={c.label} variant="card" className="flex-1 gap-0.5 px-3 py-2.5">
          <Text className="font-sans-bold text-[17px] text-ink">{c.value}</Text>
          <Text className="font-sans text-[12px] text-muted">
            {c.label}
          </Text>
        </GlassSurface>
      ))}
    </View>
  );
}

function Body({ data, onRefresh, refreshing }: { data: ChannelsOverview; onRefresh: () => void; refreshing: boolean }) {
  const { t } = useTranslation();
  const refresh = useInvalidate();
  const [sheet, setSheet] = useState<Sheet>(null);
  const [managing, setManaging] = useState<Channel | null>(null);
  const [oauthBusy, setOauthBusy] = useState<OAuthProvider | null>(null);
  const manage = data.can_manage;
  const whatsapp = data.channels.find((c) => c.channel_type === "whatsapp") ?? null;
  const full = data.channel_limit != null && data.channels_used >= data.channel_limit;

  const connectMeta = async (provider: OAuthProvider) => {
    setOauthBusy(provider);
    try {
      const url = await channelsApi.oauthUrl(provider);
      const result = await WebBrowser.openAuthSessionAsync(url, "sazai://oauth/callback");
      if (result.type === "success") {
        const label = channelLabel(provider, t);
        if (oauthSucceeded(result.url, provider)) showToast(t("chConnected", { name: label }), { tone: "success" });
        else showToast(t("chOAuthFailed"), { tone: "error" });
      }
    } catch (error) {
      showToast(formatApiError(error, t), { tone: "error" });
    } finally {
      // The account may be saved server-side even when the browser was dismissed.
      refresh("channels");
      setOauthBusy(null);
    }
  };

  const connect = (p: Provider) => {
    if (p === "email") return setSheet("email");
    if (p === "webchat") return setSheet("webchat");
    if (full) return showToast(t("chLimitReached"), { tone: "error" });
    if (p === "telegram") return setSheet("telegram");
    if (p === "whatsapp" && !data.oauth.whatsapp) return setSheet("whatsapp");
    if (p === "instagram" || p === "messenger" || p === "whatsapp") {
      if (!data.oauth[p]) return showToast(t("chOAuthUnavailable"), { tone: "error" });
      void connectMeta(p);
    }
  };

  const status = (p: Provider) => {
    if (p === "email") return data.email.configured ? (data.email.verified ? t("chActive") : t("chUnverified")) : null;
    const type = p === "webchat" ? "web_chat" : p;
    const n = data.channels.filter((c) => c.channel_type === type).length;
    return n ? t("chConnectedCount", { count: n }) : null;
  };

  const [search, setSearch] = useState("");
  return (
    <ScrollView
      contentContainerClassName="gap-4 pb-12"
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <Metrics data={data} />

      {data.channels.length ? (
        <>
          <SectionLabel text={t("chConnectedSection")} />
          {data.channels.length > 3 ? <SearchField value={search} onChange={setSearch} placeholder={t("searchHint")} /> : null}
          <View className="gap-2.5">
            {data.channels.filter((c) => matchesSearch(search, c.name, c.channel_type)).map((c) => (
              <AnimatedPressable
                key={c.id}
                disabled={!manage}
                onPress={() => setManaging(c)}
                accessibilityRole="button"
                accessibilityLabel={`${c.name}, ${channelLabel(metaType(c.channel_type), t)}, ${c.status}`}
              >
                <GlassSurface variant="card" className="flex-row items-center gap-3 p-3">
                  <ChannelIcon type={c.channel_type} />
                  <View className="flex-1 gap-0.5">
                    <Text className="font-sans-semibold text-[15px] text-ink">
                      {c.name}
                    </Text>
                    <Text className="font-sans text-[13px] text-muted">
                      {metaLine([channelLabel(metaType(c.channel_type), t), c.username ?? c.account_id])}
                    </Text>
                  </View>
                  <Pill label={t(`chStatus_${c.status}`, { defaultValue: c.status })} tone={STATUS_TONE[c.status] ?? "neutral"} />
                </GlassSurface>
              </AnimatedPressable>
            ))}
          </View>
        </>
      ) : null}

      {manage ? (
        <>
          <SectionLabel text={t("chAddSection")} />
          <View className="gap-2.5">
            {PROVIDERS.map((p) => {
              const s = status(p);
              return (
                <AnimatedPressable key={p} disabled={oauthBusy !== null} onPress={() => connect(p)} accessibilityRole="button" accessibilityLabel={channelLabel(p, t)}>
                  <GlassSurface variant="card" className="flex-row items-center gap-3 p-3">
                    <ChannelIcon type={p} />
                    <View className="flex-1 gap-0.5">
                      <Text className="font-sans-semibold text-[15px] text-ink">{channelLabel(p, t)}</Text>
                      <Text className="font-sans text-[13px] text-muted">
                        {oauthBusy === p ? t("chOpeningBrowser") : t(`chHelp_${p}`)}
                      </Text>
                    </View>
                    {s ? <Pill label={s} tone="success" /> : null}
                  </GlassSurface>
                </AnimatedPressable>
              );
            })}
          </View>
          {data.oauth.whatsapp ? (
            <AnimatedPressable onPress={() => setSheet("whatsapp")} accessibilityRole="button" className="self-center py-1">
              <Text className="font-sans-medium text-[13.5px] text-brand">{whatsapp ? t("chWhatsAppEdit") : t("chWhatsAppManual")}</Text>
            </AnimatedPressable>
          ) : null}
        </>
      ) : null}

      <ManageChannelSheet channel={managing} onClose={() => setManaging(null)} />
      <WhatsAppSheet visible={sheet === "whatsapp"} existing={whatsapp} onClose={() => setSheet(null)} />
      <TelegramSheet visible={sheet === "telegram"} onClose={() => setSheet(null)} />
      <WebChatSheet visible={sheet === "webchat"} onClose={() => setSheet(null)} />
      <EmailSheet visible={sheet === "email"} onClose={() => setSheet(null)} />
    </ScrollView>
  );
}

export function ChannelsScreen() {
  const { t } = useTranslation();
  const locked = usePlanLocked();
  const query = useWorkspaceQuery(["channels"], channelsApi.overview, { enabled: !locked, staleTime: 60_000 });
  const { pulling, onRefresh } = usePullRefresh(query.refetch);
  return (
    <SettingsPage title={t("navChannels")} scroll={false} fallback="/(app)/(tabs)/home">
      <PlanGate>
        {query.data ? (
          <Body data={query.data} refreshing={pulling} onRefresh={onRefresh} />
        ) : query.isError ? (
          <ErrorState onRetry={() => void query.refetch()} />
        ) : (
          <View className="gap-3">
            <View className="flex-row gap-2">
              {[0, 1, 2].map((i) => (
                <SkeletonBox key={i} className="h-[62px] flex-1 rounded-card" />
              ))}
            </View>
            <SkeletonList rows={6} />
          </View>
        )}
      </PlanGate>
    </SettingsPage>
  );
}
