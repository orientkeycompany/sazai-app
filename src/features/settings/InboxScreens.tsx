import { router } from "expo-router";
import { useThemeColors } from "@/features/settings/theme";
import { Plus, Trash2 } from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, ScrollView, Text, View } from "react-native";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { AppSheet } from "@/components/ui/AppSheet";
import { editDeleteActions, SwipeRow } from "@/components/ui/SwipeRow";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { LabeledField } from "@/components/ui/LabeledField";
import type { PickerOption } from "@/components/ui/OptionPickerModal";
import { PickerField } from "@/components/ui/PickerField";
import { SazButton } from "@/components/ui/SazButton";
import { SkeletonWorkspaceEditForm, SkeletonWorkspaceList } from "@/components/ui/Skeleton";
import { settingsApi } from "@/data/api/settingsApi";
import type {
  CannedResponses,
  MacroAction,
  Macros,
  SlaData,
  TeamInboxes,
} from "@/data/models/settings";
import { CrudScreen, type Values } from "@/features/settings/CrudScreen";
import {
  usePlanLocked,
  useSettingsMutation,
  useSettingsQuery,
} from "@/features/settings/hooks";
import {
  ConfirmSheet,
  EmptyState,
  ErrorState,
  QueryBoundary,
  RowGroup,
  SettingsPage,
  ToggleRow,
} from "@/features/settings/ui";

const PRIORITIES = ["low", "medium", "high", "urgent"] as const;
const PRIORITY_LABELS = {
  low: "inbPrLow",
  medium: "inbPrMedium",
  high: "inbPrHigh",
  urgent: "inbPrUrgent",
} as const;
const TICKET_TYPES = ["customer", "internal", "tracker"] as const;
const TYPE_LABELS = {
  customer: "inbTypeCustomer",
  internal: "inbTypeInternal",
  tracker: "inbTypeTracker",
} as const;
const STATUSES = ["open", "pending", "resolved", "closed"] as const;
const STATUS_LABELS = {
  open: "inbStatusOpen",
  pending: "inbStatusPending",
  resolved: "inbStatusResolved",
  closed: "inbStatusClosed",
} as const;
const ACTION_TYPES = [
  "send_reply",
  "add_tag",
  "remove_tag",
  "set_priority",
  "assign_team_inbox",
  "assign_agent",
  "change_status",
  "create_ticket",
  "apply_sla",
] as const;
const ACTION_LABELS: Record<(typeof ACTION_TYPES)[number], string> = {
  send_reply: "inbActSendReply",
  add_tag: "inbActAddTag",
  remove_tag: "inbActRemoveTag",
  set_priority: "inbActSetPriority",
  assign_team_inbox: "inbActAssignInbox",
  assign_agent: "inbActAssignAgent",
  change_status: "inbActChangeStatus",
  create_ticket: "inbActCreateTicket",
  apply_sla: "inbActApplySla",
};
const INBOX_COLORS = ["sky", "emerald", "purple", "amber", "rose"] as const;

function useOptions<K extends string>(keys: readonly K[], labels: Record<K, string>) {
  const { t } = useTranslation();
  return useMemo<PickerOption<string>[]>(
    () =>
      keys.map((value) => {
        const key: string = labels[value];
        return { value, label: t(key) };
      }),
    [keys, labels, t],
  );
}

const choiceOptions = (rows: { id: number; name: string }[]): PickerOption<string>[] =>
  rows.map((r) => ({ value: String(r.id), label: r.name }));

function str(values: Values, key: string): string {
  const v = values[key];
  return typeof v === "string" ? v : "";
}

function ids(values: Values, key: string): number[] {
  const v = values[key];
  return Array.isArray(v) ? v.map(Number) : [];
}

type Reply = CannedResponses["responses"][number];

export function SavedRepliesScreen() {
  const { t } = useTranslation();
  const starter = useSettingsMutation({
    mutationFn: () => settingsApi.loadStarterReplies(),
    invalidate: ["cannedResponses"],
    success: t("saved"),
  });

  return (
    <CrudScreen<Reply, CannedResponses>
      title={t("savedReplies")}
      name="cannedResponses"
      requiresPlan
      load={settingsApi.cannedResponses}
      items={(d) => d.responses}
      canManage={(d) => d.can_manage}
      describe={(item) => ({
        title: `/${item.shortcut}  ${item.title}`,
        subtitle: item.content,
        pill: { label: item.category },
      })}
      fields={(d) => [
        { kind: "text", key: "shortcut", label: t("savedShortcut"), placeholder: t("savedShortcutHint"), required: true, ltr: true },
        {
          kind: "select",
          key: "category",
          label: t("inbCategory"),
          options: (d.categories.length ? d.categories : ["General"]).map((c) => ({ value: c, label: c })),
        },
        { kind: "text", key: "title", label: t("inbTitle"), required: true },
        { kind: "multiline", key: "content", label: t("savedText"), placeholder: t("savedTextHint"), required: true },
      ]}
      initial={(item) => ({
        shortcut: item?.shortcut ?? "",
        category: item?.category ?? "General",
        title: item?.title ?? "",
        content: item?.content ?? "",
      })}
      toBody={(v) => ({
        shortcut: str(v, "shortcut").trim().replace(/^\//, ""),
        title: str(v, "title").trim(),
        content: str(v, "content").trim(),
        category: str(v, "category") || "General",
      })}
      save={settingsApi.saveCannedResponse}
      remove={settingsApi.deleteCannedResponse}
      emptyAction={(d) =>
        d.can_manage ? (
          <SazButton
            variant="outline"
            label={t("inbStarter")}
            loading={starter.isPending}
            onPress={() => starter.mutate()}
          />
        ) : undefined
      }
      copy={{
        add: t("savedNew"),
        edit: t("savedEdit"),
        empty: t("savedEmpty"),
        emptyBody: t("savedRepliesLead"),
        deleteTitle: (item) => t("deleteProductTitle", { name: item.title }),
        deleteBody: t("xDeleteBody"),
      }}
    />
  );
}

type Inbox = TeamInboxes["inboxes"][number];

export function TeamInboxesScreen() {
  const { t } = useTranslation();
  return (
    <CrudScreen<Inbox, TeamInboxes>
      title={t("xInboxTitle")}
      name="teamInboxes"
      requiresPlan
      load={settingsApi.teamInboxes}
      items={(d) => d.inboxes}
      canManage={(d) => d.can_manage}
      describe={(item) => ({
        title: item.name,
        subtitle: item.description || item.members.map((m) => m.name).join(", "),
        pill: { label: t("xInboxOpen", { count: item.conversations_count }), tone: "info" },
      })}
      header={(d) => (
        <RowGroup>
          <View className="flex-row justify-around p-4">
            <Stat value={d.stats?.active_conversations ?? 0} label={t("inbActiveChats")} />
            <Stat value={d.team_members.length} label={t("inbMembersKpi")} />
          </View>
        </RowGroup>
      )}
      fields={(d) => [
        { kind: "text", key: "name", label: t("xName"), placeholder: t("hInboxName"), required: true },
        { kind: "text", key: "slug", label: t("inbSlug"), ltr: true },
        { kind: "text", key: "description", label: t("inbDescription") },
        {
          kind: "select",
          key: "color",
          label: t("inbColor"),
          options: INBOX_COLORS.map((c) => ({ value: c, label: c.charAt(0).toUpperCase() + c.slice(1) })),
        },
        { kind: "multiselect", key: "members", label: t("inbMembers"), options: choiceOptions(d.team_members) },
      ]}
      initial={(item) => ({
        name: item?.name ?? "",
        slug: item?.slug ?? "",
        description: item?.description ?? "",
        color: item?.color ?? "sky",
        members: item ? item.members.map((m) => String(m.id)) : [],
      })}
      toBody={(v) => ({
        name: str(v, "name").trim(),
        slug: str(v, "slug").trim(),
        description: str(v, "description").trim(),
        color: str(v, "color") || "sky",
        member_ids: ids(v, "members"),
      })}
      save={settingsApi.saveTeamInbox}
      remove={settingsApi.deleteTeamInbox}
      copy={{
        add: t("xInboxNew"),
        edit: t("inbEditInbox"),
        empty: t("xInboxEmpty"),
        deleteTitle: (item) => t("deleteProductTitle", { name: item.name }),
        deleteBody: t("xDeleteBody"),
      }}
    />
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View className="items-center gap-0.5">
      <Text style={{ fontVariant: ["tabular-nums"] }} className="font-num-semibold text-[22px] text-ink">
        {value}
      </Text>
      <Text className="font-sans text-[12.5px] text-muted">{label}</Text>
    </View>
  );
}

type Sla = SlaData["policies"][number];

export function SlaScreen() {
  const { t } = useTranslation();
  const priorityOptions = useOptions(PRIORITIES, PRIORITY_LABELS);
  const mins = (n: number) => `${n} min`;

  return (
    <CrudScreen<Sla, SlaData>
      title={t("xSlaTitle")}
      name="slas"
      requiresPlan
      load={settingsApi.slas}
      items={(d) => d.policies}
      canManage={(d) => d.can_manage}
      describe={(item) => ({
        title: item.name,
        subtitle: `${t("inbReplyWithin")} ${mins(item.first_response_minutes)} · ${t("inbSolveWithin")} ${mins(item.resolution_minutes)} · ${item.business_hours_only ? t("inbOpeningHours") : t("inbAllTime")}`,
        pill: item.is_active ? undefined : { label: t("paused"), tone: "warning" },
      })}
      header={(d) => (
        <RowGroup>
          <View className="flex-row justify-around p-4">
            <Stat value={d.stats?.total_instances ?? 0} label={t("inbTracked")} />
            <Stat value={Math.round(d.stats?.compliance_rate ?? 100)} label={t("xSlaOnTime")} />
            <Stat value={d.stats?.breached_instances ?? 0} label={t("xSlaLate")} />
          </View>
        </RowGroup>
      )}
      fields={() => [
        { kind: "text", key: "name", label: t("xName"), placeholder: t("hSlaName"), required: true },
        { kind: "select", key: "priority", label: t("inbDefaultPriority"), options: priorityOptions },
        { kind: "number", key: "first", label: t("xSlaReply"), required: true },
        { kind: "number", key: "solve", label: t("xSlaSolve"), required: true },
        { kind: "switch", key: "hours", label: t("inbOpeningHours") },
      ]}
      initial={(item) => ({
        name: item?.name ?? "",
        priority: item?.priority ?? "medium",
        first: item ? String(item.first_response_minutes) : "",
        solve: item ? String(item.resolution_minutes) : "",
        hours: item?.business_hours_only ?? true,
      })}
      toBody={(v) => ({
        name: str(v, "name").trim(),
        priority: str(v, "priority") || "medium",
        first_response_minutes: Number.parseInt(str(v, "first"), 10) || 1,
        resolution_minutes: Number.parseInt(str(v, "solve"), 10) || 1,
        business_hours_only: v.hours === true,
      })}
      save={settingsApi.saveSla}
      remove={settingsApi.deleteSla}
      rowActions={(item) => [
        {
          label: item.is_active ? t("inbPause") : t("inbTurnOn"),
          run: () => settingsApi.toggleSla(item.id),
          success: t("saved"),
        },
      ]}
      copy={{
        add: t("xSlaNew"),
        edit: t("inbEditSla"),
        empty: t("xSlaEmpty"),
        deleteTitle: (item) => t("deleteProductTitle", { name: item.name }),
        deleteBody: t("xDeleteBody"),
      }}
    />
  );
}

export function TicketSettingsScreen() {
  const { t } = useTranslation();
  const locked = usePlanLocked();
  const query = useSettingsQuery("ticketSettings", settingsApi.ticketSettings, !locked);
  const priorityOptions = useOptions(PRIORITIES, PRIORITY_LABELS);
  const typeOptions = useOptions(TICKET_TYPES, TYPE_LABELS);
  const [draft, setDraft] = useState<Record<string, unknown> | null>(null);

  const saveMutation = useSettingsMutation({
    mutationFn: (body: Record<string, unknown>) => settingsApi.saveTicketSettings(body),
    invalidate: ["ticketSettings"],
    success: t("saved"),
    onSuccess: () => setDraft(null),
  });

  if (locked) return <LockedPage title={t("xTktTypesTitle")} />;

  return (
    <SettingsPage title={t("xTktTypesTitle")}>
      <QueryBoundary query={query} skeleton={<SkeletonWorkspaceEditForm />}>
        {(data) => {
          const base = data.settings;
          const current = {
            auto_ticket_on_escalation: base?.auto_ticket_on_escalation ?? true,
            default_priority: base?.default_priority ?? "medium",
            default_type: base?.default_type ?? "customer",
            default_team_inbox_id: base?.default_team_inbox_id ?? null,
            customer_portal_visible: base?.customer_portal_visible ?? true,
            require_resolution_note: base?.require_resolution_note ?? false,
            ...draft,
          } as Record<string, unknown>;
          const set = (key: string, value: unknown) => setDraft((d) => ({ ...d, [key]: value }));
          const inboxOptions: PickerOption<string>[] = [
            { value: "", label: t("inbNone") },
            ...choiceOptions(data.team_inboxes),
          ];
          return (
            <>
              {!data.can_manage ? (
                <Text className="font-sans text-[13.5px] text-muted">{t("inbReadOnly")}</Text>
              ) : null}
              <RowGroup>
                <ToggleRow
                  title={t("xTktAuto")}
                  subtitle={t("xTktAutoSub")}
                  value={current.auto_ticket_on_escalation === true}
                  disabled={!data.can_manage}
                  onChange={(v) => set("auto_ticket_on_escalation", v)}
                />
                <ToggleRow
                  title={t("inbPortal")}
                  value={current.customer_portal_visible === true}
                  disabled={!data.can_manage}
                  onChange={(v) => set("customer_portal_visible", v)}
                />
                <ToggleRow
                  title={t("inbResolutionNote")}
                  value={current.require_resolution_note === true}
                  disabled={!data.can_manage}
                  onChange={(v) => set("require_resolution_note", v)}
                />
              </RowGroup>
              <GlassSurface variant="card" className="gap-3.5 p-4">
                <PickerField<string>
                  label={t("inbDefaultPriority")}
                  value={String(current.default_priority)}
                  options={priorityOptions}
                  disabled={!data.can_manage}
                  onChange={(v) => set("default_priority", v)}
                />
                <PickerField<string>
                  label={t("inbDefaultType")}
                  value={String(current.default_type)}
                  options={typeOptions}
                  disabled={!data.can_manage}
                  onChange={(v) => set("default_type", v)}
                />
                <PickerField<string>
                  label={t("inbDefaultInbox")}
                  value={current.default_team_inbox_id == null ? "" : String(current.default_team_inbox_id)}
                  options={inboxOptions}
                  disabled={!data.can_manage}
                  onChange={(v) => set("default_team_inbox_id", v === "" ? null : Number(v))}
                />
              </GlassSurface>
              {data.can_manage ? (
                <SazButton
                  label={t("save")}
                  loading={saveMutation.isPending}
                  disabled={draft === null}
                  onPress={() => saveMutation.mutate(current)}
                />
              ) : null}
            </>
          );
        }}
      </QueryBoundary>
    </SettingsPage>
  );
}

function LockedPage({ title }: { title: string }) {
  const { t } = useTranslation();
  return (
    <SettingsPage title={title}>
      <EmptyState
        title={t("inbLockedTitle")}
        body={t("inbLockedBody")}
        action={
          <SazButton label={t("setSubscription")} onPress={() => router.push("/(app)/settings/billing")} />
        }
      />
    </SettingsPage>
  );
}

type Macro = Macros["macros"][number];
type ActionDraft = { type: string; payload: Record<string, unknown> };

function ActionEditor({
  index,
  action,
  data,
  onChange,
  onRemove,
}: {
  index: number;
  action: ActionDraft;
  data: Macros;
  onChange: (next: ActionDraft) => void;
  onRemove: () => void;
}) {
  const colors = useThemeColors();
  const { t } = useTranslation();
  const typeOptions = useOptions(ACTION_TYPES, ACTION_LABELS);
  const priorityOptions = useOptions(PRIORITIES, PRIORITY_LABELS);
  const statusOptions = useOptions(STATUSES, STATUS_LABELS);
  const ticketTypeOptions = useOptions(TICKET_TYPES, TYPE_LABELS);
  const setPayload = (key: string, value: unknown) =>
    onChange({ ...action, payload: { ...action.payload, [key]: value } });
  const text = (key: string) => (typeof action.payload[key] === "string" ? (action.payload[key] as string) : "");
  const num = (key: string) => (action.payload[key] == null ? null : String(action.payload[key]));

  return (
    <GlassSurface variant="card" className="gap-3 p-4">
      <View className="flex-row items-center justify-between">
        <Text className="font-sans-semibold text-[14px] text-ink">{t("inbStep", { n: index + 1 })}</Text>
        <AnimatedPressable
          onPress={onRemove}
          accessibilityRole="button"
          accessibilityLabel={t("inbRemoveStep")}
          className="h-10 w-10 items-center justify-center"
        >
          <Trash2 size={18} strokeWidth={1.75} color={colors.danger} />
        </AnimatedPressable>
      </View>
      <PickerField<string>
        label={t("inbAction")}
        value={action.type || null}
        options={typeOptions}
        onChange={(type) => onChange({ type, payload: {} })}
      />
      {action.type === "send_reply" ? (
        <LabeledField label={t("inbMessage")} multiline value={text("content")} onChangeText={(v) => setPayload("content", v)} className="min-h-[80px] pt-2" />
      ) : null}
      {action.type === "add_tag" || action.type === "remove_tag" ? (
        <LabeledField label={t("inbTag")} value={text("tag")} onChangeText={(v) => setPayload("tag", v)} />
      ) : null}
      {action.type === "set_priority" ? (
        <PickerField<string> label={t("inbDefaultPriority")} value={text("priority") || null} options={priorityOptions} onChange={(v) => setPayload("priority", v)} />
      ) : null}
      {action.type === "change_status" ? (
        <PickerField<string> label={t("inbStatus")} value={text("status") || null} options={statusOptions} onChange={(v) => setPayload("status", v)} />
      ) : null}
      {action.type === "create_ticket" ? (
        <PickerField<string> label={t("inbDefaultType")} value={text("type") || null} options={ticketTypeOptions} onChange={(v) => setPayload("type", v)} />
      ) : null}
      {action.type === "assign_team_inbox" ? (
        <PickerField<string> label={t("inbPickInbox")} value={num("team_inbox_id")} options={choiceOptions(data.team_inboxes)} onChange={(v) => setPayload("team_inbox_id", Number(v))} />
      ) : null}
      {action.type === "assign_agent" ? (
        <PickerField<string> label={t("inbPickAgent")} value={num("user_id")} options={choiceOptions(data.agents)} onChange={(v) => setPayload("user_id", Number(v))} />
      ) : null}
      {action.type === "apply_sla" ? (
        <PickerField<string> label={t("inbPickSla")} value={num("sla_policy_id")} options={choiceOptions(data.sla_policies)} onChange={(v) => setPayload("sla_policy_id", Number(v))} />
      ) : null}
    </GlassSurface>
  );
}

export function MacrosScreen() {
  const { t } = useTranslation();
  const locked = usePlanLocked();
  const query = useSettingsQuery("macros", settingsApi.macros, !locked);
  const [editing, setEditing] = useState<{ item: Macro | null } | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [actions, setActions] = useState<ActionDraft[]>([]);
  const [nameError, setNameError] = useState<string>();
  const [deleting, setDeleting] = useState<Macro | null>(null);

  const close = useCallback(() => setEditing(null), []);
  const saveMutation = useSettingsMutation({
    mutationFn: (vars: { id: number | null; body: Record<string, unknown> }) =>
      settingsApi.saveMacro(vars.id, vars.body),
    invalidate: ["macros"],
    success: t("saved"),
    onSuccess: close,
  });
  const deleteMutation = useSettingsMutation({
    mutationFn: (id: number) => settingsApi.deleteMacro(id),
    invalidate: ["macros"],
    success: t("deleted"),
    onSuccess: () => {
      setDeleting(null);
      close();
    },
  });

  const open = useCallback((item: Macro | null) => {
    setName(item?.name ?? "");
    setDescription(item?.description ?? "");
    setActions(
      item
        ? item.actions.map((a: MacroAction) => ({ type: a.type, payload: { ...a.payload } }))
        : [{ type: "send_reply", payload: {} }],
    );
    setNameError(undefined);
    setEditing({ item });
  }, []);

  const submit = () => {
    if (name.trim().length < 2) {
      setNameError(t("errRequired"));
      return;
    }
    saveMutation.mutate({
      id: editing?.item?.id ?? null,
      body: { name: name.trim(), description: description.trim(), actions },
    });
  };

  if (locked) return <LockedPage title={t("xMacroTitle")} />;

  const data = query.data;
  const addButton = data?.can_manage ? (
    <AnimatedPressable
      onPress={() => open(null)}
      accessibilityRole="button"
      accessibilityLabel={t("xMacroNew")}
      className="h-10 w-10 items-center justify-center rounded-[12px] bg-brand"
    >
      <Plus size={19} strokeWidth={2} color="#FFFFFF" />
    </AnimatedPressable>
  ) : undefined;

  return (
    <SettingsPage title={t("xMacroTitle")} right={addButton} scroll={false}>
      {data === undefined ? (
        query.isError ? (
          <ErrorState onRetry={() => void query.refetch()} />
        ) : (
          <SkeletonWorkspaceList rows={5} />
        )
      ) : (
        <FlatList
          data={data.macros}
          keyExtractor={(m) => String(m.id)}
          ItemSeparatorComponent={() => <View className="h-2.5" />}
          renderItem={({ item }) => (
            <SwipeRow actions={data.can_manage ? editDeleteActions(t, () => open(item), () => setDeleting(item)) : []}>
            <GlassSurface variant="card">
              <AnimatedPressable
                onPress={data.can_manage ? () => open(item) : undefined}
                accessibilityRole="button"
                accessibilityLabel={item.name}
                className="gap-1 p-4"
              >
                <Text className="font-sans-semibold text-[15px] text-ink">{item.name}</Text>
                <Text numberOfLines={2} className="font-sans text-[13px] leading-[19px] text-muted">
                  {item.actions.map((a) => a.description || a.type).join(" · ")}
                </Text>
              </AnimatedPressable>
            </GlassSurface>
            </SwipeRow>
          )}
          ListEmptyComponent={<EmptyState title={t("xMacroEmpty")} body={t("xMacroEmptyMsg")} />}
          contentContainerClassName="pb-12"
        />
      )}

      <AppSheet padded
        visible={editing !== null}
        title={editing?.item ? t("inbEditMacro") : t("xMacroNew")}
        onClose={saveMutation.isPending ? () => undefined : close}
        onDelete={editing?.item ? () => setDeleting(editing.item) : undefined}
        deleteLoading={deleteMutation.isPending}
        deleteDisabled={saveMutation.isPending}
        footer={<SazButton label={t("save")} loading={saveMutation.isPending} onPress={submit} />}
      >
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-3.5 pb-4">
          <LabeledField label={t("xName")} placeholder={t("hMacroName")} value={name} error={nameError} onChangeText={setName} />
          <LabeledField label={t("inbDescription")} value={description} onChangeText={setDescription} />
          {data
            ? actions.map((action, index) => (
                <ActionEditor
                  key={index}
                  index={index}
                  action={action}
                  data={data}
                  onChange={(next) => setActions((list) => list.map((a, i) => (i === index ? next : a)))}
                  onRemove={() => setActions((list) => list.filter((_, i) => i !== index))}
                />
              ))
            : null}
          <SazButton
            variant="outline"
            label={t("inbAddStep")}
            onPress={() => setActions((list) => [...list, { type: "send_reply", payload: {} }])}
          />
        </ScrollView>
      </AppSheet>

      <ConfirmSheet
        visible={deleting !== null}
        title={deleting ? t("deleteProductTitle", { name: deleting.name }) : ""}
        body={t("xDeleteBody")}
        confirmLabel={t("delete")}
        destructive
        loading={deleteMutation.isPending}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
        onClose={() => setDeleting(null)}
      />
    </SettingsPage>
  );
}
