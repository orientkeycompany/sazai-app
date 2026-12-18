import { router, type Href } from "expo-router";
import { Plus, Zap } from "lucide-react-native";
import { memo, useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, RefreshControl, Switch, Text, View } from "react-native";

import { usePullRefresh } from "@/core/ui/filterLoading";
import { PlanGate } from "@/components/app/PlanGate";
import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { SkeletonBox, SkeletonList } from "@/components/ui/Skeleton";
import { editDeleteActions, RowMenuButton, SwipeRow } from "@/components/ui/SwipeRow";
import { confirmNative } from "@/core/ui/confirm";
import { automationsApi } from "@/data/api/automationsApi";
import { AUTOMATION_TEMPLATES, type AutomationsOverview, type AutomationTemplate, type FlowSummary } from "@/data/models/automations";
import { useWorkspaceMutation, useWorkspaceQuery } from "@/data/query/workspaceQuery";
import { usePlanLocked } from "@/features/settings/hooks";
import { matchesSearch, SearchField } from "@/features/crm/ui";
import { useThemeColors } from "@/features/settings/theme";
import { EmptyState, ErrorState, SectionLabel, SettingsPage } from "@/features/settings/ui";

export const triggerLabel = (type: string) => `flowTrigger_${type}`;
const openBuilder = (id?: string) => router.push((id ? `/automations/builder?id=${id}` : "/automations/builder") as Href);

const FlowRow = memo(function FlowRow({
  item,
  manage,
  onToggle,
  onDelete,
}: {
  item: FlowSummary;
  manage: boolean;
  onToggle: (f: FlowSummary) => void;
  onDelete: (f: FlowSummary) => void;
}) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const actions = manage ? editDeleteActions(t, () => openBuilder(item.id), () => onDelete(item)) : [];
  return (
    <SwipeRow actions={actions}>
    <GlassSurface variant="card" className="flex-row items-center">
      <AnimatedPressable
        onPress={() => openBuilder(item.id)}
        accessibilityRole="button"
        accessibilityLabel={`${item.name}, ${t(triggerLabel(item.trigger_type))}`}
        className="flex-1 flex-row items-center gap-3 p-3"
      >
        <View className="h-10 w-10 items-center justify-center rounded-xl bg-brand-soft">
          <Zap size={18} strokeWidth={1.8} color={colors.brand} />
        </View>
        <View className="flex-1 gap-0.5">
          <Text className="font-sans-semibold text-[15px] text-ink">
            {item.name}
          </Text>
          <Text className="font-sans text-[13px] text-muted">
            {t(triggerLabel(item.trigger_type))}
          </Text>
        </View>
      </AnimatedPressable>
      <Switch
        value={item.is_active}
        disabled={!manage}
        onValueChange={() => onToggle(item)}
        accessibilityLabel={`${t("flowEnabled")}, ${item.name}`}
        trackColor={{ false: colors.border, true: colors.brand }}
        thumbColor="#FFFFFF"
      />
      {manage ? <RowMenuButton title={item.name} actions={actions} /> : <View className="w-3" />}
    </GlassSurface>
    </SwipeRow>
  );
});

function Separator() {
  return <View className="h-2.5" />;
}

function Header({ data, onTemplate, busy }: { data: AutomationsOverview; onTemplate: (t: AutomationTemplate) => void; busy: boolean }) {
  const { t } = useTranslation();
  const cells = [
    { label: t("flowStatActive"), value: data.stats.active },
    { label: t("flowStatRuns"), value: data.stats.total_runs },
    { label: t("flowStatSuccess"), value: `${data.stats.success_rate}%` },
  ];
  return (
    <View className="gap-3 pb-3">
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
      {data.can_manage ? (
        <>
          <SectionLabel text={t("flowTemplates")} />
          <View className="flex-row flex-wrap gap-2">
            {AUTOMATION_TEMPLATES.map((tpl) => (
              <AnimatedPressable
                key={tpl}
                disabled={busy}
                onPress={() => onTemplate(tpl)}
                accessibilityRole="button"
                className="rounded-full border border-border bg-surface px-3.5 py-2"
              >
                <Text className="font-sans-medium text-[13.5px] text-text2">{t(`flowTemplate_${tpl}`)}</Text>
              </AnimatedPressable>
            ))}
          </View>
          <SectionLabel text={t("flowYours")} />
        </>
      ) : null}
    </View>
  );
}

export function AutomationsScreen() {
  const { t } = useTranslation();
  const locked = usePlanLocked();
  const query = useWorkspaceQuery(["automations"], automationsApi.overview, { enabled: !locked, staleTime: 60_000 });
  const { pulling, onRefresh } = usePullRefresh(query.refetch);
  const manage = query.data?.can_manage ?? false;

  const toggle = useWorkspaceMutation({ mutationFn: (f: FlowSummary) => automationsApi.toggle(f.id), invalidate: ["automations"] });
  const remove = useWorkspaceMutation({ mutationFn: (f: FlowSummary) => automationsApi.remove(f.id), invalidate: ["automations"], success: t("flowDeleted") });
  const template = useWorkspaceMutation({
    mutationFn: automationsApi.fromTemplate,
    invalidate: ["automations"],
    success: t("flowCreated"),
    onSuccess: (flow) => openBuilder(flow.id),
  });

  const [search, setSearch] = useState("");
  const onToggle = useCallback((f: FlowSummary) => toggle.mutate(f), [toggle]);
  const onDelete = useCallback(
    (f: FlowSummary) =>
      void confirmNative({ title: t("flowDeleteTitle", { name: f.name }), message: t("flowDeleteBody"), confirmLabel: t("delete"), destructive: true }).then(
        (ok) => ok && remove.mutate(f),
      ),
    [remove, t],
  );
  const renderItem = useCallback(
    ({ item }: { item: FlowSummary }) => <FlowRow item={item} manage={manage} onToggle={onToggle} onDelete={onDelete} />,
    [manage, onToggle, onDelete],
  );

  const right = manage ? (
    <AnimatedPressable onPress={() => openBuilder()} accessibilityRole="button" accessibilityLabel={t("flowNew")} className="h-10 w-10 items-center justify-center rounded-[12px] bg-brand">
      <Plus size={19} strokeWidth={2} color="#FFFFFF" />
    </AnimatedPressable>
  ) : undefined;

  return (
    <SettingsPage title={t("navAutomations")} right={right} scroll={false} fallback="/(app)/(tabs)/home">
      <PlanGate>
        {query.data ? (
          <FlatList
            data={query.data.flows.filter((f) => matchesSearch(search, f.name))}
            keyboardDismissMode="on-drag"
            keyExtractor={(f) => f.id}
            renderItem={renderItem}
            ItemSeparatorComponent={Separator}
            ListHeaderComponent={
              <>
                <Header data={query.data} onTemplate={(tpl) => template.mutate(tpl)} busy={template.isPending} />
                {query.data.flows.length ? (
                  <View className="pb-3">
                    <SearchField value={search} onChange={setSearch} placeholder={t("searchHint")} />
                  </View>
                ) : null}
              </>
            }
            ListEmptyComponent={<EmptyState title={t("flowEmptyTitle")} body={t("flowEmptyBody")} />}
            contentContainerClassName="pb-12"
            refreshControl={<RefreshControl refreshing={pulling} onRefresh={onRefresh} />}
          />
        ) : query.isError ? (
          <ErrorState onRetry={() => void query.refetch()} />
        ) : (
          <View className="gap-3">
            <View className="flex-row gap-2">
              {[0, 1, 2].map((i) => (
                <SkeletonBox key={i} className="h-[62px] flex-1 rounded-card" />
              ))}
            </View>
            <SkeletonList rows={5} />
          </View>
        )}
      </PlanGate>
    </SettingsPage>
  );
}
