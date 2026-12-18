import { router, type Href } from "expo-router";
import { Plus, RefreshCw, Send } from "lucide-react-native";
import { memo, useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, RefreshControl, ScrollView, Text, View } from "react-native";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { AppSheet } from "@/components/ui/AppSheet";
import { FilterChips } from "@/components/ui/FilterChips";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { LabeledField } from "@/components/ui/LabeledField";
import { SazButton } from "@/components/ui/SazButton";
import { CampaignListSkeleton, SkeletonList } from "@/components/ui/Skeleton";
import { TopProgressBar } from "@/components/ui/TopProgressBar";
import { metaLine } from "@/core/utils/bidi";
import { isolateLtr } from "@/core/utils/money";
import { usePullRefresh, useSwapSkeleton } from "@/core/ui/filterLoading";
import { RowMenuButton, SwipeRow } from "@/components/ui/SwipeRow";
import { timeAgo } from "@/core/utils/time";
import type { CursorPage } from "@/data/api/cursor";
import { campaignsApi, templatesApi } from "@/data/api/crmApi";
import { CAMPAIGN_STATUSES, TEMPLATE_CATEGORIES, type Campaign, type CampaignStatusFilter, type Template } from "@/data/models/crm";
import { useWorkspaceInfinite, useWorkspaceMutation, useWorkspaceQuery } from "@/data/query/workspaceQuery";
import { HeaderButton, ListFooter, ListSeparator, SearchField, StatRow, useDebounced } from "@/features/crm/ui";
import { Chip } from "@/features/settings/CrudScreen";
import { useThemeColors } from "@/features/settings/theme";
import { EmptyState, ErrorState, Pill, SettingsPage, type PillTone } from "@/features/settings/ui";
import { showToast } from "@/state/toastStore";

type View_ = "campaigns" | "templates";

export function campaignTone(status: string): PillTone {
  if (status === "completed") return "success";
  if (status === "processing" || status === "scheduled") return "info";
  if (status === "failed") return "danger";
  return "neutral";
}

export function templateTone(status: string): PillTone {
  const s = status.toLowerCase();
  if (s === "approved") return "success";
  if (s === "rejected") return "danger";
  if (s === "pending" || s === "submitted") return "warning";
  return "neutral";
}

/** Status label key with a readable fallback for values the app has no copy for. */
export const statusKey = (status: string) => `cmpStatus_${status.toLowerCase()}`;

export function ProgressBar({ value }: { value: number }) {
  return (
    <View className="h-1.5 overflow-hidden rounded-full bg-field">
      <View style={{ width: `${Math.max(0, Math.min(100, value))}%` }} className="h-full rounded-full bg-brand" />
    </View>
  );
}

const CampaignRow = memo(function CampaignRow({ item }: { item: Campaign }) {
  const { t, i18n } = useTranslation();
  const when = item.scheduled_at && item.status === "scheduled" ? item.scheduled_at : item.created_at;
  return (
    <AnimatedPressable onPress={() => router.push(`/campaigns/${item.id}` as Href)} accessibilityRole="button" accessibilityLabel={`${item.name}, ${t(statusKey(item.status), { defaultValue: item.status })}`}>
      <GlassSurface variant="card" className="gap-2.5 p-3.5">
        <View className="flex-row items-center gap-3">
          <View className="flex-1 gap-0.5">
            <Text className="font-sans-semibold text-[15px] text-ink">
              {item.name}
            </Text>
            <Text className="font-sans text-[13px] text-muted">
              {metaLine([item.template_name, when ? timeAgo(when, t, i18n.language) : null, t("cmpRecipients", { count: item.total_recipients })])}
            </Text>
          </View>
          <Pill label={t(statusKey(item.status), { defaultValue: item.status })} tone={campaignTone(item.status)} />
        </View>
        {item.status === "processing" ? <ProgressBar value={item.progress} /> : null}
        <Text style={{ fontVariant: ["tabular-nums"] }} className="font-num text-[12.5px] text-text2">
          {t("cmpRowStats", { sent: item.sent_count, read: Math.round(item.read_rate), replies: item.reply_count })}
        </Text>
      </GlassSurface>
    </AnimatedPressable>
  );
});

function CampaignList() {
  const { t } = useTranslation();
  const [status, setStatus] = useState<CampaignStatusFilter>("all");
  const [searchText, setSearchText] = useState("");
  const search = useDebounced(searchText);
  const summary = useWorkspaceQuery(["campaigns-summary"], campaignsApi.summary, { staleTime: 60_000 });
  const query = useWorkspaceInfinite<CursorPage<Campaign>>(["campaigns", { status, search }], (cursor) => campaignsApi.list({ status, search }, cursor), {
    keepPrevious: true,
  });
  const items = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);
  const s = summary.data;
  const colors = useThemeColors();
  const swapping = useSwapSkeleton(query.isPlaceholderData);
  const onEnd = useCallback(() => {
    if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
  }, [query]);
  const refresh = useCallback(() => {
    void query.refetch();
    void summary.refetch();
  }, [query, summary]);
  const { pulling, onRefresh } = usePullRefresh(useCallback(() => Promise.all([query.refetch(), summary.refetch()]), [query, summary]));

  return (
    <FlatList
      data={query.data && !swapping ? items : []}
      keyExtractor={(c) => String(c.id)}
      renderItem={({ item }) => <CampaignRow item={item} />}
      ItemSeparatorComponent={ListSeparator}
      onEndReached={onEnd}
      onEndReachedThreshold={0.4}
      keyboardDismissMode="on-drag"
      contentContainerClassName="pb-12"
      refreshControl={<RefreshControl refreshing={pulling} onRefresh={onRefresh} tintColor={colors.brand} colors={[colors.brand]} />}
      ListHeaderComponent={
        <View className="gap-3 pb-3">
          <StatRow
            cells={
              s
                ? [
                    { label: t("cmpSent"), value: s.total_sent },
                    { label: t("cmpReplyRate"), value: s.reply_rate, unit: "percent" as const },
                    { label: t("cmpLeftThisMonth"), value: isolateLtr(`${s.monthly_remaining}/${s.monthly_limit}`) },
                  ]
                : null
            }
          />
          <SearchField value={searchText} onChange={setSearchText} placeholder={t("cmpSearchHint")} />
          <FilterChips
            chips={CAMPAIGN_STATUSES.map((k) => ({ key: k, label: k === "all" ? t("inbFolderAll") : t(statusKey(k)) }))}
            value={status}
            onChange={setStatus}
            maxVisible={3}
          />
          <TopProgressBar visible={query.isPlaceholderData} />
        </View>
      }
      ListEmptyComponent={
        query.data && !swapping ? (
          search || status !== "all" ? (
            <EmptyState title={t("cmpNoMatches")} />
          ) : (
            <EmptyState
              title={t("cmpEmptyTitle")}
              body={t("cmpEmptyBody")}
              action={<SazButton label={t("homeNewCampaign")} onPress={() => router.push("/campaigns/create")} />}
            />
          )
        ) : query.isError ? (
          <ErrorState onRetry={refresh} />
        ) : (
          <CampaignListSkeleton rows={5} />
        )
      }
      ListFooterComponent={<ListFooter loading={query.isFetchingNextPage} />}
    />
  );
}

function TemplateSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [language, setLanguage] = useState("en_US");
  const [category, setCategory] = useState<string>("MARKETING");
  const [body, setBody] = useState("");
  const create = useWorkspaceMutation({
    mutationFn: () => templatesApi.create({ name, language: language.trim(), body, category }),
    invalidate: ["templates"],
    success: t("tplCreated"),
    onSuccess: () => {
      setName("");
      setBody("");
      onClose();
    },
  });
  return (
    <AppSheet
      padded
      visible={visible}
      title={t("tplAdd")}
      subtitle={t("tplAddBody")}
      onClose={onClose}
      footer={
        <SazButton label={t("save")} loading={create.isPending} disabled={!name.trim() || !body.trim() || !language.trim()} onPress={() => create.mutate()} />
      }
    >
      <ScrollView contentContainerClassName="gap-3 pb-6" keyboardShouldPersistTaps="handled">
        <LabeledField label={t("tplName")} placeholder="eid_offer" autoCapitalize="none" ltr required showRequiredMark value={name} onChangeText={setName} />
        <LabeledField label={t("tplLanguage")} autoCapitalize="none" ltr value={language} onChangeText={setLanguage} />
        <Text className="font-sans-medium text-[13.5px] text-text2">{t("tplCategory")}</Text>
        <View className="flex-row flex-wrap gap-2">
          {TEMPLATE_CATEGORIES.map((c) => (
            <Chip key={c} label={t(`tplCat_${c}`)} selected={category === c} onPress={() => setCategory(c)} />
          ))}
        </View>
        <LabeledField label={t("tplBody")} placeholder={t("tplBodyHint")} multiline maxLength={2000} required showRequiredMark value={body} onChangeText={setBody} />
      </ScrollView>
    </AppSheet>
  );
}

const TemplateRow = memo(function TemplateRow({ item, onSubmit }: { item: Template; onSubmit: (tpl: Template) => void }) {
  const { t } = useTranslation();
  const actions = item.can_submit ? [{ key: "submit", label: t("tplSubmit"), Icon: Send, tone: "brand" as const, flipRtl: true, onPress: () => onSubmit(item) }] : [];
  return (
    <SwipeRow actions={actions}>
    <GlassSurface variant="card" className="flex-row items-center">
      <View className="flex-1 gap-1 p-3.5">
        <View className="flex-row items-center gap-2">
          <Text className="flex-1 font-sans-semibold text-[15px] text-ink">
            {item.name}
          </Text>
          <Pill label={t(`tplStatus_${item.status.toLowerCase()}`, { defaultValue: item.status })} tone={templateTone(item.status)} />
        </View>
        <Text className="font-sans text-[13px] leading-[19px] text-muted">
          {item.body}
        </Text>
        <Text className="font-sans text-[12px] text-faint">{metaLine([item.category, item.language])}</Text>
        {item.rejected_reason ? <Text className="font-sans text-[12.5px] text-danger">{item.rejected_reason}</Text> : null}
      </View>
      <RowMenuButton title={item.name} actions={actions} />
    </GlassSurface>
    </SwipeRow>
  );
});

function TemplateList({ creating, onCloseCreate }: { creating: boolean; onCloseCreate: () => void }) {
  const { t } = useTranslation();
  const query = useWorkspaceInfinite<CursorPage<Template>>(["templates"], (cursor) => templatesApi.list(cursor), { staleTime: 60_000 });
  const { pulling, onRefresh } = usePullRefresh(query.refetch);
  const items = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);
  const submit = useWorkspaceMutation({ mutationFn: (tpl: Template) => templatesApi.submit(tpl.id), invalidate: ["templates"], success: t("tplSubmitted") });
  const onSubmit = useCallback((tpl: Template) => submit.mutate(tpl), [submit]);
  return (
    <>
      <FlatList
        data={query.data ? items : []}
        keyExtractor={(x) => String(x.id)}
        renderItem={({ item }) => <TemplateRow item={item} onSubmit={onSubmit} />}
        ItemSeparatorComponent={ListSeparator}
        contentContainerClassName="pb-12"
        onEndReached={() => query.hasNextPage && !query.isFetchingNextPage && void query.fetchNextPage()}
        refreshControl={<RefreshControl refreshing={pulling} onRefresh={onRefresh} />}
        ListEmptyComponent={
          query.data ? (
            <EmptyState title={t("tplEmptyTitle")} body={t("tplEmptyBody")} />
          ) : query.isError ? (
            <ErrorState onRetry={() => void query.refetch()} />
          ) : (
            <SkeletonList rows={5} />
          )
        }
        ListFooterComponent={<ListFooter loading={query.isFetchingNextPage} />}
      />
      <TemplateSheet visible={creating} onClose={onCloseCreate} />
    </>
  );
}

export function CampaignsScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const [view, setView] = useState<View_>("campaigns");
  const [creatingTemplate, setCreatingTemplate] = useState(false);
  const sync = useWorkspaceMutation({
    mutationFn: templatesApi.sync,
    invalidate: ["templates", "campaign-options"],
    onSuccess: (n) => showToast(t("tplSynced", { count: n }), { tone: "success" }),
  });

  return (
    <SettingsPage
      title={t("navCampaigns")}
      scroll={false}
      fallback="/(app)/(tabs)/home"
      right={
        <View className="flex-row gap-2">
          {view === "templates" ? (
            <HeaderButton label={t("tplSync")} busy={sync.isPending} onPress={() => sync.mutate()}>
              <RefreshCw size={18} strokeWidth={1.9} color={colors.text2} />
            </HeaderButton>
          ) : null}
          <HeaderButton
            primary
            label={view === "templates" ? t("tplAdd") : t("homeNewCampaign")}
            onPress={() => (view === "templates" ? setCreatingTemplate(true) : router.push("/campaigns/create"))}
          >
            <Plus size={19} strokeWidth={2} color="#FFFFFF" />
          </HeaderButton>
        </View>
      }
    >
      <View className="pb-3">
        <FilterChips
          chips={[
            { key: "campaigns" as View_, label: t("navCampaigns") },
            { key: "templates" as View_, label: t("tplTitle") },
          ]}
          value={view}
          onChange={setView}
        />
      </View>
      {view === "campaigns" ? <CampaignList /> : <TemplateList creating={creatingTemplate} onCloseCreate={() => setCreatingTemplate(false)} />}
    </SettingsPage>
  );
}
