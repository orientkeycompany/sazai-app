import { router, type Href } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { GlassSurface } from "@/components/ui/GlassSurface";
import { InfoBanner } from "@/components/ui/InfoBanner";
import { LabeledField } from "@/components/ui/LabeledField";
import { PickerField } from "@/components/ui/PickerField";
import { SazButton } from "@/components/ui/SazButton";
import { SkeletonField } from "@/components/ui/Skeleton";
import { confirmNative } from "@/core/ui/confirm";
import { campaignsApi } from "@/data/api/crmApi";
import { CAMPAIGN_SEGMENTS, type CampaignSegment } from "@/data/models/crm";
import { useWorkspaceMutation, useWorkspaceQuery } from "@/data/query/workspaceQuery";
import { Chip } from "@/features/settings/CrudScreen";
import { EmptyState, ErrorState, SettingsPage, ToggleRow } from "@/features/settings/ui";

export function CampaignCreateScreen() {
  const { t } = useTranslation();
  const options = useWorkspaceQuery(["campaign-options"], campaignsApi.options, { staleTime: 60_000 });
  const [name, setName] = useState("");
  const [templateId, setTemplateId] = useState<number | null>(null);
  const [segment, setSegment] = useState<CampaignSegment>("all");
  const [tags, setTags] = useState<string[]>([]);
  const [onlyNoReply, setOnlyNoReply] = useState(false);

  const launch = useWorkspaceMutation({
    mutationFn: () => campaignsApi.create({ name, message_template_id: templateId ?? 0, segment, tags, only_no_reply: onlyNoReply }),
    invalidate: ["campaigns", "campaigns-summary", "campaign-options"],
    success: t("cmpLaunched"),
    onSuccess: (c) => router.replace(`/campaigns/${c.id}` as Href),
  });

  const data = options.data;
  const template = data?.templates.find((x) => x.id === templateId) ?? null;
  const noQuota = data ? data.monthly_remaining <= 0 : false;
  const ready = name.trim().length > 0 && templateId !== null && !noQuota;

  const confirmLaunch = () =>
    void confirmNative({ title: t("cmpLaunchTitle", { name: name.trim() }), message: t("cmpLaunchBody"), confirmLabel: t("cmpLaunch") }).then(
      (ok) => ok && launch.mutate(),
    );

  return (
    <SettingsPage
      title={t("homeNewCampaign")}
      fallback="/campaigns"
      footer={
        data && data.templates.length ? (
          <View className="mx-auto w-full max-w-[640px] border-t border-divider bg-page px-5 pt-3">
            <SazButton label={t("cmpLaunch")} loading={launch.isPending} disabled={!ready} onPress={confirmLaunch} />
          </View>
        ) : undefined
      }
    >
      {data ? (
        data.templates.length === 0 ? (
          <EmptyState
            title={t("cmpNoTemplates")}
            body={t("cmpNoTemplatesBody")}
            action={<SazButton variant="outline" label={t("tplTitle")} onPress={() => router.replace("/campaigns")} />}
          />
        ) : (
          <>
            <InfoBanner message={t("cmpQuota", { left: data.monthly_remaining, limit: data.monthly_limit })} />
            <LabeledField label={t("cmpName")} required showRequiredMark value={name} onChangeText={setName} maxLength={255} />
            <PickerField
              label={t("cmpTemplate")}
              required
              value={templateId}
              options={data.templates.map((x) => ({ value: x.id, label: x.name }))}
              onChange={setTemplateId}
              placeholder={t("cmpTemplateHint")}
              searchable
            />
            {template ? (
              <GlassSurface variant="card" className="p-3.5">
                <Text className="font-sans text-[14px] leading-[21px] text-text2">{template.body}</Text>
              </GlassSurface>
            ) : null}
            <Text className="font-sans-medium text-[13.5px] text-text2">{t("cmpAudience")}</Text>
            <View className="flex-row flex-wrap gap-2">
              {CAMPAIGN_SEGMENTS.map((s) => (
                <Chip key={s} label={t(`cmpSegment_${s}`)} selected={segment === s} onPress={() => setSegment(s)} />
              ))}
            </View>
            {data.tags.length ? (
              <>
                <Text className="font-sans-medium text-[13.5px] text-text2">{t("cmpTags")}</Text>
                <View className="flex-row flex-wrap gap-2">
                  {data.tags.slice(0, 40).map((tag) => (
                    <Chip
                      key={tag}
                      label={tag}
                      selected={tags.includes(tag)}
                      onPress={() => setTags((cur) => (cur.includes(tag) ? cur.filter((x) => x !== tag) : cur.length < 20 ? [...cur, tag] : cur))}
                    />
                  ))}
                </View>
              </>
            ) : null}
            <GlassSurface variant="card">
              <ToggleRow title={t("cmpOnlyNoReply")} subtitle={t("cmpOnlyNoReplyBody")} value={onlyNoReply} onChange={setOnlyNoReply} />
            </GlassSurface>
          </>
        )
      ) : options.isError ? (
        <ErrorState onRetry={() => void options.refetch()} />
      ) : (
        <View className="gap-4">
          <SkeletonField />
          <SkeletonField />
          <SkeletonField multiline />
        </View>
      )}
    </SettingsPage>
  );
}
