import { router, type Href } from "expo-router";
import { MessageCircle } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { RefreshControl, ScrollView, Text, View } from "react-native";

import { metaLine } from "@/core/utils/bidi";
import { usePullRefresh } from "@/core/ui/filterLoading";
import { PlanGate } from "@/components/app/PlanGate";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { LabeledField } from "@/components/ui/LabeledField";
import { PickerField } from "@/components/ui/PickerField";
import { SazButton } from "@/components/ui/SazButton";
import { SkeletonBox } from "@/components/ui/Skeleton";
import { timeAgo } from "@/core/utils/time";
import { ticketsApi } from "@/data/api/crmApi";
import { TICKET_CATEGORIES, TICKET_PRIORITIES, TICKET_STATUSES } from "@/data/models/crm";
import { useWorkspaceMutation, useWorkspaceQuery } from "@/data/query/workspaceQuery";
import { usePlanLocked } from "@/features/settings/hooks";
import { useThemeColors } from "@/features/settings/theme";
import { ErrorState, Pill, SectionLabel, SettingsPage } from "@/features/settings/ui";
import { priorityTone, ticketStatusTone } from "@/features/tickets/TicketsScreen";

export function TicketDetailScreen({ id }: { id: number }) {
  const { t, i18n } = useTranslation();
  const colors = useThemeColors();
  const locked = usePlanLocked();
  const [note, setNote] = useState("");
  const query = useWorkspaceQuery(["ticket", id], () => ticketsApi.show(id), { staleTime: 15_000, enabled: !locked });
  const { pulling, onRefresh } = usePullRefresh(query.refetch);
  const update = useWorkspaceMutation({
    mutationFn: (patch: Parameters<typeof ticketsApi.update>[1]) => ticketsApi.update(id, patch),
    invalidate: ["ticket", "tickets"],
    success: t("tktUpdated"),
  });
  const addNote = useWorkspaceMutation({
    mutationFn: () => ticketsApi.addNote(id, note),
    invalidate: ["ticket"],
    success: t("tktNoteAdded"),
    onSuccess: () => setNote(""),
  });
  const d = query.data;
  const tk = d?.ticket;
  const manage = d?.can_manage ?? false;
  const unassigned = 0;

  return (
    <SettingsPage title={tk ? `#${tk.number}` : t("navTickets")} scroll={false} fallback="/tickets">
      <PlanGate>
        <ScrollView
          contentContainerClassName="gap-4 pb-12"
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={pulling} onRefresh={onRefresh} />}
        >
          {d && tk ? (
            <>
              <GlassSurface variant="card" className="gap-2.5 p-4">
                <Text className="font-sans-bold text-[18px] leading-[24px] text-ink">{tk.subject}</Text>
                <View className="flex-row flex-wrap gap-2">
                  <Pill label={t(`tktStatus_${tk.status}`, { defaultValue: tk.status })} tone={ticketStatusTone(tk.status)} />
                  <Pill label={t(`tktPriority_${tk.priority}`, { defaultValue: tk.priority })} tone={priorityTone(tk.priority)} />
                  {tk.sla_status ? <Pill label={t(`tktSla_${tk.sla_status}`, { defaultValue: tk.sla_status })} tone={tk.sla_status === "breached" ? "danger" : "neutral"} /> : null}
                </View>
                <Text className="font-sans text-[13px] text-muted">
                  {metaLine([tk.contact_name, tk.created_at ? timeAgo(tk.created_at, t, i18n.language) : null])}
                </Text>
                {tk.description ? <Text className="font-sans text-[14.5px] leading-[22px] text-text2">{tk.description}</Text> : null}
                {tk.conversation_id ? (
                  <SazButton
                    variant="outline"
                    compact
                    label={t("tktOpenChat")}
                    icon={<MessageCircle size={16} strokeWidth={1.9} color={colors.brand} />}
                    onPress={() => router.push(`/chat/${tk.conversation_id}` as Href)}
                  />
                ) : null}
              </GlassSurface>

              <View className="gap-3">
                <PickerField
                  label={t("tktStatus")}
                  value={tk.status}
                  disabled={!manage || update.isPending}
                  options={TICKET_STATUSES.map((s) => ({ value: s as string, label: t(`tktStatus_${s}`) }))}
                  onChange={(status) => update.mutate({ status })}
                />
                <PickerField
                  label={t("tktPriority")}
                  value={tk.priority}
                  disabled={!manage || update.isPending}
                  options={TICKET_PRIORITIES.map((p) => ({ value: p as string, label: t(`tktPriority_${p}`) }))}
                  onChange={(priority) => update.mutate({ priority })}
                />
                <PickerField
                  label={t("tktCategory")}
                  value={tk.category}
                  disabled={!manage || update.isPending}
                  options={TICKET_CATEGORIES.map((c) => ({ value: c as string, label: t(`tktCategory_${c}`) }))}
                  onChange={(category) => update.mutate({ category })}
                />
                <PickerField
                  label={t("tktAssignee")}
                  value={tk.assigned_user_id ?? unassigned}
                  disabled={!manage || update.isPending}
                  searchable={d.assignees.length > 8}
                  options={[{ value: unassigned, label: t("tktUnassigned") }, ...d.assignees.map((a) => ({ value: a.id, label: a.name }))]}
                  onChange={(v) => update.mutate({ assigned_user_id: v === unassigned ? null : v })}
                />
              </View>

              {manage ? (
                <View className="gap-2">
                  <LabeledField label={t("tktAddNote")} placeholder={t("tktNoteHint")} multiline maxLength={10000} value={note} onChangeText={setNote} />
                  <SazButton label={t("tktSaveNote")} loading={addNote.isPending} disabled={note.trim().length < 2} onPress={() => addNote.mutate()} />
                </View>
              ) : null}

              {d.activities.length ? (
                <>
                  <SectionLabel text={t("tktActivity")} />
                  <GlassSurface variant="card" className="px-4">
                    {d.activities.map((a, i) => (
                      <View key={a.id} className={`gap-1 py-3 ${i ? "border-t border-border" : ""}`}>
                        <Text className="font-sans text-[12.5px] text-muted">
                          {metaLine([a.author ?? t("tktSystem"), a.created_at ? timeAgo(a.created_at, t, i18n.language) : null])}
                        </Text>
                        <Text className="font-sans text-[14px] leading-[21px] text-ink">{a.body || t(`tktActivity_${a.type}`, { defaultValue: a.type })}</Text>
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
              <SkeletonBox className="h-[150px] rounded-card" />
              <SkeletonBox className="h-[56px] rounded-card" />
              <SkeletonBox className="h-[56px] rounded-card" />
            </View>
          )}
        </ScrollView>
      </PlanGate>
    </SettingsPage>
  );
}
