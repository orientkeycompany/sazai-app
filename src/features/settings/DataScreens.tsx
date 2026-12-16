import { useQueryClient } from "@tanstack/react-query";
import { router, type Href } from "expo-router";
import { Plus } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, Share, Text, View } from "react-native";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { AppSheet } from "@/components/ui/AppSheet";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { LabeledField } from "@/components/ui/LabeledField";
import { PasswordField } from "@/components/ui/PasswordField";
import { SazButton } from "@/components/ui/SazButton";
import { SkeletonWorkspaceList } from "@/components/ui/Skeleton";
import { useBlockBackNavigation } from "@/core/navigation/useBlockBackNavigation";
import { settingsApi } from "@/data/api/settingsApi";
import type { FeedbackItem } from "@/data/models/settings";
import { Chip } from "@/features/settings/CrudScreen";
import { useSettingsMutation, useSettingsQuery } from "@/features/settings/hooks";
import {
  ConfirmSheet,
  EmptyState,
  ListRow,
  Pill,
  QueryBoundary,
  RowGroup,
  SectionLabel,
  SettingsPage,
  type PillTone,
} from "@/features/settings/ui";
import { useSessionStore } from "@/state/sessionStore";
import { showToast } from "@/state/toastStore";

const open = (href: string) => () => router.push(href as Href);

/* ---------------- Data export ---------------- */

export function DataExportScreen() {
  const { t } = useTranslation();
  const query = useSettingsQuery("export", settingsApi.exportOverview);
  const download = useSettingsMutation({
    mutationFn: (kind: "account" | "ai") => settingsApi.exportFile(kind),
    onSuccess: (file) => void Share.share({ title: file.filename, message: file.json }),
  });

  return (
    <SettingsPage title={t("setExport")}>
      <QueryBoundary query={query} skeleton={<SkeletonWorkspaceList rows={4} />}>
        {(data) => (
          <>
            <GlassSurface variant="card" className="gap-2 p-4">
              <Text className="font-sans-semibold text-[15px] text-ink">{t("expIncludedTitle")}</Text>
              {[t("expIncludedProfile"), t("expIncludedWorkspaces"), t("expIncludedLogs")].map((line) => (
                <Text key={line} className="font-sans text-[13.5px] leading-[20px] text-text2">
                  {`• ${line}`}
                </Text>
              ))}
              <Text className="font-sans text-[13px] leading-[19px] text-muted">{t("expExclusionNote")}</Text>
            </GlassSurface>
            <SazButton
              label={t("xExpDownload")}
              loading={download.isPending && download.variables === "account"}
              onPress={() => download.mutate("account")}
            />
            {data.can_export_ai ? (
              <GlassSurface variant="card" className="gap-2 p-4">
                <Text className="font-sans text-[13.5px] text-muted">{t("expAiSub")}</Text>
                <SazButton
                  variant="outline"
                  label={t("xExpAi")}
                  loading={download.isPending && download.variables === "ai"}
                  onPress={() => download.mutate("ai")}
                />
              </GlassSurface>
            ) : null}
            <RowGroup>
              <ListRow title={t("xExpRecovery")} subtitle={t("xExpRecoverySub")} chevron onPress={open("/(app)/settings/feedback")} />
              <ListRow title={t("setDeleteAccount")} subtitle={t("expDeleteSub")} danger chevron onPress={open("/(app)/settings/danger-zone")} />
            </RowGroup>
          </>
        )}
      </QueryBoundary>
    </SettingsPage>
  );
}

/* ---------------- Feedback ---------------- */

const CATEGORIES: [string, string][] = [
  ["feature_request", "xFbFeature"],
  ["bug_report", "xFbBug"],
  ["ai_quality", "xFbAi"],
  ["billing", "xFbBilling"],
  ["general_feedback", "fbGeneral"],
];
const STATUS_LABELS: Record<string, [string, PillTone]> = {
  new: ["fbNew", "info"],
  in_review: ["fbInReview", "warning"],
  planned: ["fbPlanned", "info"],
  completed: ["fbCompleted", "success"],
  closed: ["fbClosed", "neutral"],
};

function ThreadSheet({ item, onClose }: { item: FeedbackItem | null; onClose: () => void }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [reply, setReply] = useState("");
  const send = useSettingsMutation({
    mutationFn: () => settingsApi.replyFeedback(item?.id ?? 0, reply.trim()),
    invalidate: ["feedback"],
    success: t("fbReplySent"),
    onSuccess: () => {
      setReply("");
      void queryClient.invalidateQueries({ queryKey: ["settings"], predicate: (q) => q.queryKey[2] === "feedback" });
      onClose();
    },
  });
  const thread = item ? [{ id: -1, sender_type: "customer", sender_name: "", message: item.message, created_at: item.created_at }, ...item.messages] : [];

  return (
    <AppSheet padded
      visible={item !== null}
      title={item?.subject ?? ""}
      onClose={send.isPending ? () => undefined : onClose}
      footer={
        <View className="gap-2.5">
          <LabeledField label={t("fbReplyHint")} value={reply} onChangeText={setReply} multiline className="min-h-[56px] pt-2" />
          <SazButton label={t("send")} loading={send.isPending} disabled={reply.trim().length === 0} onPress={() => send.mutate()} />
        </View>
      }
    >
      <ScrollView contentContainerClassName="gap-3 pb-4">
        {thread.map((m) => {
          const admin = m.sender_type === "admin";
          return (
            <View key={m.id} className={admin ? "items-start" : "items-end"}>
              <View className={admin ? "max-w-[85%] gap-1 rounded-card bg-field p-3.5" : "max-w-[85%] gap-1 rounded-card bg-brand-soft p-3.5"}>
                <Text className="font-sans-semibold text-[12.5px] text-muted">{admin ? t("fbTeam") : t("fbYou")}</Text>
                <Text selectable className="font-sans text-[14.5px] leading-[21px] text-ink">{m.message}</Text>
              </View>
            </View>
          );
        })}
      </ScrollView>
    </AppSheet>
  );
}

export function FeedbackScreen() {
  const { t } = useTranslation();
  const query = useSettingsQuery("feedback", settingsApi.feedback);
  const [composeOpen, setComposeOpen] = useState(false);
  const [category, setCategory] = useState("feature_request");
  const [rating, setRating] = useState(5);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<{ subject?: string; message?: string }>({});
  const [thread, setThread] = useState<FeedbackItem | null>(null);

  const submit = useSettingsMutation({
    mutationFn: () => settingsApi.submitFeedback({ category, rating, subject: subject.trim(), message: message.trim() }),
    invalidate: ["feedback"],
    success: t("xFbThanks"),
    onSuccess: () => {
      setComposeOpen(false);
      setSubject("");
      setMessage("");
    },
  });
  const validate = () => {
    const next: { subject?: string; message?: string } = {};
    if (subject.trim().length < 3) next.subject = t("errRequired");
    if (message.trim().length < 10) next.message = t("errRequired");
    setErrors(next);
    if (!next.subject && !next.message) submit.mutate();
  };

  const addButton = (
    <AnimatedPressable
      onPress={() => setComposeOpen(true)}
      accessibilityRole="button"
      accessibilityLabel={t("xFbSend")}
      className="h-10 w-10 items-center justify-center rounded-[12px] bg-brand"
    >
      <Plus size={19} strokeWidth={2} color="#FFFFFF" />
    </AnimatedPressable>
  );

  return (
    <SettingsPage title={t("setHelp")} right={addButton}>
      <QueryBoundary query={query} skeleton={<SkeletonWorkspaceList rows={4} />}>
        {(data) => (
          <>
            <GlassSurface variant="card" className="flex-row justify-around p-4">
              {[
                [data.stats?.total ?? 0, t("total")],
                [data.stats?.in_review ?? 0, t("fbInReview")],
                [data.stats?.planned ?? 0, t("fbPlanned")],
                [data.stats?.completed ?? 0, t("fbCompleted")],
              ].map(([value, label]) => (
                <View key={String(label)} className="items-center gap-0.5">
                  <Text style={{ fontVariant: ["tabular-nums"] }} className="font-num-semibold text-[20px] text-ink">{value}</Text>
                  <Text className="font-sans text-[12px] text-muted">{label}</Text>
                </View>
              ))}
            </GlassSurface>
            {data.submissions.length === 0 ? (
              <EmptyState title={t("xFbEmpty")} />
            ) : (
              <RowGroup>
                {data.submissions.map((item) => {
                  const [label, tone] = STATUS_LABELS[item.status] ?? ["fbNew", "neutral" as PillTone];
                  return (
                    <ListRow
                      key={item.id}
                      title={item.subject}
                      subtitle={`${t("fbRepliesCount", { count: item.messages.length })} · ${item.message}`}
                      trailing={<Pill label={t(label)} tone={tone} />}
                      onPress={() => setThread(item)}
                    />
                  );
                })}
              </RowGroup>
            )}
          </>
        )}
      </QueryBoundary>

      <AppSheet padded
        visible={composeOpen}
        title={t("xFbSend")}
        onClose={submit.isPending ? () => undefined : () => setComposeOpen(false)}
        footer={<SazButton label={t("send")} loading={submit.isPending} onPress={validate} />}
      >
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-3.5 pb-4">
          <View className="gap-1.5">
            <Text className="font-sans-medium text-[13.5px] text-text2">{t("fbCategory")}</Text>
            <View className="flex-row flex-wrap gap-2">
              {CATEGORIES.map(([value, label]) => (
                <Chip key={value} label={t(label)} selected={category === value} onPress={() => setCategory(value)} />
              ))}
            </View>
          </View>
          <View className="gap-1.5">
            <Text className="font-sans-medium text-[13.5px] text-text2">{t("fbRating")}</Text>
            <View className="flex-row gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <Chip key={n} label={String(n)} selected={rating === n} onPress={() => setRating(n)} />
              ))}
            </View>
          </View>
          <LabeledField label={t("fbSubject")} placeholder={t("fbSubjectHint")} value={subject} onChangeText={setSubject} error={errors.subject} />
          <LabeledField label={t("xMessage")} placeholder={t("fbMessageHint")} value={message} onChangeText={setMessage} error={errors.message} multiline className="min-h-[110px] pt-2" />
        </ScrollView>
      </AppSheet>
      <ThreadSheet item={thread} onClose={() => setThread(null)} />
    </SettingsPage>
  );
}

/* ---------------- Danger zone ---------------- */

export function DangerZoneScreen() {
  const { t } = useTranslation();
  const user = useSessionStore((s) => s.user);
  const signOut = useSessionStore((s) => s.signOut);
  const queryClient = useQueryClient();
  const query = useSettingsQuery("dangerZone", settingsApi.dangerZone);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [secret, setSecret] = useState("");

  const destroy = useSettingsMutation({
    mutationFn: (requiresPassword: boolean) =>
      settingsApi.deleteAccount(requiresPassword ? { password: secret } : { confirm_email: secret.trim() }),
    onSuccess: async () => {
      showToast(t("accountDeleted"), { tone: "success" });
      try {
        await signOut();
      } finally {
        queryClient.clear();
      }
    },
  });
  useBlockBackNavigation(destroy.isPending);

  return (
    <SettingsPage title={t("setDanger")}>
      <QueryBoundary query={query} skeleton={<SkeletonWorkspaceList rows={3} />}>
        {(data) => (
          <>
            <ListRow title={t("dzDownloadFirst")} subtitle={t("dzDownloadFirstSub")} chevron onPress={open("/(app)/settings/export")} />
            <GlassSurface variant="card" className="gap-2 p-4">
              <Text className="font-sans-semibold text-[15px] text-ink">{t("dzWhatHappens")}</Text>
              {[t("dzBullet1"), t("dzBullet2"), t("dzBullet3")].map((line) => (
                <Text key={line} className="font-sans text-[13.5px] leading-[20px] text-text2">{`• ${line}`}</Text>
              ))}
            </GlassSurface>
            {data.owned_teams.length > 0 ? (
              <>
                <SectionLabel text={t("dzOwnedTeams")} />
                <RowGroup>
                  {data.owned_teams.map((team) => (
                    <ListRow key={team.id} title={team.name} subtitle={t("dzMembersCount", { count: team.members_count })} />
                  ))}
                </RowGroup>
              </>
            ) : null}
            <SazButton
              variant="outline"
              className="border-danger"
              label={t("setDeleteAccount")}
              onPress={() => {
                setSecret("");
                setConfirmOpen(true);
              }}
            />
            <ConfirmSheet
              visible={confirmOpen}
              title={t("setDeleteAccount")}
              body={t("deleteAccountBody")}
              confirmLabel={t("setDeleteAccount")}
              destructive
              loading={destroy.isPending}
              onConfirm={() => secret.trim() && destroy.mutate(data.requires_password)}
              onClose={() => setConfirmOpen(false)}
            >
              {data.requires_password ? (
                <PasswordField label={t("password")} placeholder={t("dzConfirmPassword")} value={secret} onChangeText={setSecret} />
              ) : (
                <LabeledField
                  label={t("dzConfirmEmailLabel")}
                  placeholder={t("dzConfirmEmail", { email: data.user_email || user?.email || "" })}
                  value={secret}
                  onChangeText={setSecret}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  ltr
                />
              )}
            </ConfirmSheet>
          </>
        )}
      </QueryBoundary>
    </SettingsPage>
  );
}
