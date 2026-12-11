import { router, type Href } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text } from "react-native";

import { PlanGate } from "@/components/app/PlanGate";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { InfoBanner } from "@/components/ui/InfoBanner";
import { LabeledField } from "@/components/ui/LabeledField";
import { PickerField } from "@/components/ui/PickerField";
import { SazButton } from "@/components/ui/SazButton";
import { SkeletonWorkspaceEditForm } from "@/components/ui/Skeleton";
import { useBlockBackNavigation } from "@/core/navigation/useBlockBackNavigation";
import { automationsApi, type FlowInput } from "@/data/api/automationsApi";
import { countSteps, MAX_STEPS, TRIGGER_TYPES, type Assignee, type Flow } from "@/data/models/automations";
import { useWorkspaceMutation, useWorkspaceQuery } from "@/data/query/workspaceQuery";
import { triggerLabel } from "@/features/automations/AutomationsScreen";
import { stepsComplete, StepsEditor } from "@/features/automations/StepsEditor";
import { ErrorState, SectionLabel, SettingsPage, ToggleRow } from "@/features/settings/ui";

const EMPTY: FlowInput = {
  name: "",
  is_active: true,
  trigger_type: "keyword",
  trigger_config: { keywords: [], match_type: "contains", tag: "" },
  steps: [],
};

function Form({ id, flow, assignees, canEdit }: { id: string | null; flow: Flow | null; assignees: Assignee[]; canEdit: boolean }) {
  const { t } = useTranslation();
  const [form, setForm] = useState<FlowInput>(() =>
    flow ? { name: flow.name, is_active: flow.is_active, trigger_type: flow.trigger_type, trigger_config: flow.trigger_config, steps: flow.steps } : EMPTY,
  );
  const [keywords, setKeywords] = useState(form.trigger_config.keywords.join(", "));
  const set = <K extends keyof FlowInput>(key: K, value: FlowInput[K]) => setForm((f) => ({ ...f, [key]: value }));
  const config = { ...form.trigger_config, keywords: keywords.split(",").map((k) => k.trim()).filter(Boolean) };
  const total = countSteps(form.steps);

  const save = useWorkspaceMutation({
    mutationFn: (input: FlowInput) => automationsApi.save(id, input),
    invalidate: ["automations", "automation"],
    success: t("flowSaved"),
    onSuccess: () => router.back(),
  });
  useBlockBackNavigation(save.isPending);

  const valid =
    form.name.trim().length > 0 &&
    total > 0 &&
    total <= MAX_STEPS &&
    stepsComplete(form.steps) &&
    (form.trigger_type !== "keyword" || config.keywords.length > 0) &&
    (form.trigger_type !== "tag_added" || config.tag.trim().length > 0);

  return (
    <>
      {canEdit ? null : <InfoBanner message={t("flowReadOnly")} />}
      <LabeledField label={t("flowName")} value={form.name} editable={canEdit} maxLength={255} onChangeText={(v) => set("name", v)} />
      <GlassSurface variant="card">
        <ToggleRow title={t("flowEnabled")} value={form.is_active} disabled={!canEdit} onChange={(v) => set("is_active", v)} />
      </GlassSurface>

      <SectionLabel text={t("flowTrigger")} />
      <PickerField
        label={t("flowTriggerType")}
        value={form.trigger_type}
        options={TRIGGER_TYPES.map((v) => ({ value: v, label: t(triggerLabel(v)) }))}
        disabled={!canEdit}
        onChange={(v) => set("trigger_type", v)}
      />
      {form.trigger_type === "keyword" ? (
        <>
          <LabeledField label={t("flowKeywords")} value={keywords} editable={canEdit} placeholder={t("flowKeywordsHint")} onChangeText={setKeywords} />
          <PickerField
            label={t("flowMatch")}
            value={form.trigger_config.match_type}
            options={[
              { value: "contains" as const, label: t("flowMatchContains") },
              { value: "exact" as const, label: t("flowMatchExact") },
            ]}
            disabled={!canEdit}
            onChange={(match_type) => set("trigger_config", { ...form.trigger_config, match_type })}
          />
        </>
      ) : null}
      {form.trigger_type === "tag_added" ? (
        <LabeledField
          label={t("flowTag")}
          value={form.trigger_config.tag}
          editable={canEdit}
          maxLength={80}
          onChangeText={(tag) => set("trigger_config", { ...form.trigger_config, tag })}
        />
      ) : null}

      <SectionLabel text={t("flowSteps")} />
      <Text className="font-sans text-[13px] text-muted">{t("flowStepCount", { count: total, max: MAX_STEPS })}</Text>
      <StepsEditor steps={form.steps} onChange={(steps) => set("steps", steps)} assignees={assignees} disabled={!canEdit} canAdd={total < MAX_STEPS} />

      {canEdit ? (
        <SazButton label={t("save")} loading={save.isPending} disabled={!valid} className="mt-2" onPress={() => save.mutate({ ...form, trigger_config: config })} />
      ) : null}
    </>
  );
}

export function AutomationBuilderScreen({ id }: { id: string | null }) {
  const { t } = useTranslation();
  const overview = useWorkspaceQuery(["automations"], automationsApi.overview);
  const flow = useWorkspaceQuery(["automation", id], () => automationsApi.show(id ?? ""), { enabled: id !== null, staleTime: 0 });
  const ready = id === null ? overview.data : flow.data;
  const failed = id === null ? overview.isError : flow.isError;

  return (
    <SettingsPage title={id ? (flow.data?.name ?? t("navAutomations")) : t("flowNew")} fallback={"/automations" as Href}>
      <PlanGate>
        {ready ? (
          <Form
            key={id ?? "new"}
            id={id}
            flow={flow.data ?? null}
            assignees={flow.data?.assignees ?? overview.data?.assignees ?? []}
            canEdit={id === null ? (overview.data?.can_manage ?? false) : (flow.data?.can_edit ?? false)}
          />
        ) : failed ? (
          <ErrorState onRetry={() => void (id === null ? overview.refetch() : flow.refetch())} />
        ) : (
          <SkeletonWorkspaceEditForm />
        )}
      </PlanGate>
    </SettingsPage>
  );
}
