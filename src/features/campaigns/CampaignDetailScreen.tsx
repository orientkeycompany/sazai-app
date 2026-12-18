import { useTranslation } from "react-i18next";
import { RefreshControl, ScrollView, Text, View } from "react-native";

import { metaLine } from "@/core/utils/bidi";
import { usePullRefresh } from "@/core/ui/filterLoading";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { SazButton } from "@/components/ui/SazButton";
import { SkeletonBox } from "@/components/ui/Skeleton";
import { confirmNative } from "@/core/ui/confirm";
import { timeAgo } from "@/core/utils/time";
import { campaignsApi } from "@/data/api/crmApi";
import { useWorkspaceMutation, useWorkspaceQuery } from "@/data/query/workspaceQuery";
import { campaignTone, ProgressBar, statusKey } from "@/features/campaigns/CampaignsScreen";
import { StatRow } from "@/features/crm/ui";
import { ErrorState, Pill, SectionLabel, SettingsPage } from "@/features/settings/ui";

export function CampaignDetailScreen({ id }: { id: number }) {
  const { t, i18n } = useTranslation();
  const query = useWorkspaceQuery(["campaign", id], () => campaignsApi.show(id), {
    staleTime: 15_000,
    // Live progress only while it sends.
    refetchInterval: (d) => (d?.status === "processing" ? 10_000 : false),
  });
  const { pulling, onRefresh } = usePullRefresh(query.refetch);
  const cancel = useWorkspaceMutation({
    mutationFn: () => campaignsApi.cancel(id),
    invalidate: ["campaign", "campaigns", "campaigns-summary"],
    success: t("cmpCancelled"),
  });
  const c = query.data;

  return (
    <SettingsPage title={c?.name ?? t("navCampaigns")} scroll={false} fallback="/campaigns">
      <ScrollView
        contentContainerClassName="gap-4 pb-12"
        refreshControl={<RefreshControl refreshing={pulling} onRefresh={onRefresh} />}
      >
        {c ? (
          <>
            <GlassSurface variant="card" className="gap-3 p-4">
              <View className="flex-row items-center gap-2">
                <Text className="flex-1 font-sans text-[13px] text-muted">
                  {metaLine([c.template_name, c.created_at ? timeAgo(c.created_at, t, i18n.language) : null, t(`cmpSegment_${c.segment}`, { defaultValue: c.segment })])}
                </Text>
                <Pill label={t(statusKey(c.status), { defaultValue: c.status })} tone={campaignTone(c.status)} />
              </View>
              <ProgressBar value={c.progress} />
              <Text className="font-sans text-[14px] leading-[21px] text-text2">{c.message}</Text>
            </GlassSurface>
            <StatRow
              cells={[
                { label: t("cmpRecipientsLabel"), value: c.total_recipients },
                { label: t("cmpSent"), value: c.sent_count },
                { label: t("cmpFailed"), value: c.failed_count },
              ]}
            />
            <StatRow
              cells={[
                { label: t("cmpDelivered"), value: Math.round(c.delivery_rate), unit: "percent" as const },
                { label: t("cmpRead"), value: Math.round(c.read_rate), unit: "percent" as const },
                { label: t("cmpReplyRate"), value: Math.round(c.reply_rate), unit: "percent" as const },
              ]}
            />
            {c.can_cancel ? (
              <SazButton
                variant="outline"
                label={t("cmpCancel")}
                loading={cancel.isPending}
                onPress={() =>
                  void confirmNative({ title: t("cmpCancelTitle"), message: t("cmpCancelBody"), confirmLabel: t("cmpCancel"), destructive: true }).then(
                    (ok) => ok && cancel.mutate(),
                  )
                }
              />
            ) : null}
            {c.recipients.length ? (
              <>
                <SectionLabel text={t("cmpRecipientsLabel")} />
                <GlassSurface variant="card" className="px-4">
                  {c.recipients.map((r, i) => (
                    <View key={r.id} className={`flex-row items-center gap-3 py-3 ${i ? "border-t border-border" : ""}`}>
                      <View className="flex-1 gap-0.5">
                        <Text className="font-sans-medium text-[14.5px] text-ink">
                          {r.name || r.phone}
                        </Text>
                        <Text className={r.error ? "font-sans text-[12.5px] text-danger" : "font-sans text-[12.5px] text-muted"}>
                          {r.error ?? r.phone ?? ""}
                        </Text>
                      </View>
                      <Pill label={t(`cmpRecipient_${r.status}`, { defaultValue: r.status })} tone={r.replied_at ? "success" : r.error ? "danger" : "neutral"} />
                    </View>
                  ))}
                </GlassSurface>
              </>
            ) : null}
          </>
        ) : query.isError ? (
          <ErrorState onRetry={() => void query.refetch()} />
        ) : (
          <View className="gap-3">
            <SkeletonBox className="h-[140px] rounded-card" />
            <SkeletonBox className="h-[62px] rounded-card" />
            <SkeletonBox className="h-[62px] rounded-card" />
          </View>
        )}
      </ScrollView>
    </SettingsPage>
  );
}
