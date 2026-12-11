import { useInfiniteQuery } from "@tanstack/react-query";
import { router, type Href } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Share, Text, View } from "react-native";

import { AppSheet } from "@/components/ui/AppSheet";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { LabeledField } from "@/components/ui/LabeledField";
import { PasswordField } from "@/components/ui/PasswordField";
import { PickerField } from "@/components/ui/PickerField";
import { SazButton } from "@/components/ui/SazButton";
import { SkeletonWorkspaceList } from "@/components/ui/Skeleton";
import { useBlockBackNavigation } from "@/core/navigation/useBlockBackNavigation";
import { settingsApi, type AuditFilters } from "@/data/api/settingsApi";
import type { AuditEntry, SessionItem } from "@/data/models/settings";
import { Chip } from "@/features/settings/CrudScreen";
import { settingsKey, useSettingsMutation, useSettingsQuery } from "@/features/settings/hooks";
import {
  ConfirmSheet,
  EmptyState,
  ListRow,
  Pill,
  QueryBoundary,
  RowGroup,
  SectionLabel,
  SettingsPage,
} from "@/features/settings/ui";
import { useSessionStore } from "@/state/sessionStore";
import { showToast } from "@/state/toastStore";

const when = (iso?: string | null) => (iso ? new Date(iso).toLocaleString() : "");
const open = (href: string) => () => router.push(href as Href);

/* ---------------- Security (password + phone factor) ---------------- */

function PasswordSheet({ visible, hasPassword, onClose }: { visible: boolean; hasPassword: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const setAuthenticated = useSessionStore((s) => s.setAuthenticated);
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const save = useSettingsMutation({
    mutationFn: () => settingsApi.updatePassword({ current: hasPassword ? current : undefined, password, confirmation }),
    success: t("passwordUpdated"),
    onSuccess: (user) => {
      setAuthenticated(user);
      setCurrent("");
      setPassword("");
      setConfirmation("");
      onClose();
    },
  });
  useBlockBackNavigation(save.isPending);

  const submit = () => {
    const next: Record<string, string> = {};
    if (hasPassword && !current) next.current = t("enterCurrentPassword");
    if (password.length < 8) next.password = t("errPasswordShort");
    if (confirmation !== password) next.confirmation = t("errPasswordMismatch");
    setErrors(next);
    if (Object.keys(next).length === 0) save.mutate();
  };

  return (
    <AppSheet padded
      visible={visible}
      title={hasPassword ? t("changePassword") : t("secSetPassword")}
      onClose={save.isPending ? () => undefined : onClose}
      footer={<SazButton label={t("updatePassword")} loading={save.isPending} onPress={submit} />}
    >
      <View className="gap-3.5 pb-4">
        {hasPassword ? (
          <PasswordField label={t("currentPassword")} placeholder={t("currentPasswordHint")} value={current} onChangeText={setCurrent} error={errors.current} />
        ) : null}
        <PasswordField label={t("newPassword")} placeholder={t("newPasswordHint")} value={password} onChangeText={setPassword} error={errors.password} />
        <PasswordField label={t("confirmPassword")} placeholder={t("passwordRepeatHint")} value={confirmation} onChangeText={setConfirmation} error={errors.confirmation} />
      </View>
    </AppSheet>
  );
}

type PhoneMode = "on" | "off" | null;

function PhoneSheet({ mode, channels, onClose }: { mode: PhoneMode; channels: string[]; onClose: () => void }) {
  const { t } = useTranslation();
  const setAuthenticated = useSessionStore((s) => s.setAuthenticated);
  const refreshUser = useSessionStore((s) => s.refreshUser);
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [channel, setChannel] = useState(channels[0] ?? "sms");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [codes, setCodes] = useState<string[] | null>(null);

  const reset = () => {
    setPassword("");
    setCode("");
    setSent(false);
    setCodes(null);
    onClose();
  };
  const send = useSettingsMutation({
    mutationFn: () =>
      settingsApi.sendPhoneCode({
        password,
        purpose: mode === "on" ? "enroll" : "current",
        channel,
        ...(mode === "on" ? { phone: phone.trim() } : {}),
      }),
    success: t("verificationCodeRequested"),
    onSuccess: () => setSent(true),
  });
  const verify = useSettingsMutation({
    mutationFn: async () => {
      const recovery = code.length > 8;
      const result = await settingsApi.verifyPhoneCode({
        password,
        ...(recovery ? { recovery_code: code } : { code }),
      });
      if (mode === "off") await settingsApi.disablePhoneFactor(password);
      return result;
    },
    invalidate: ["security"],
    onSuccess: async (result) => {
      if (mode === "off") {
        showToast(t("secPhoneOff"), { tone: "success" });
        void refreshUser().then(setAuthenticated);
        reset();
      } else {
        void refreshUser().then(setAuthenticated);
        setCodes(result);
      }
    },
  });
  useBlockBackNavigation(send.isPending || verify.isPending);

  return (
    <AppSheet padded
      visible={mode !== null}
      title={codes ? t("secPhoneOnDone") : mode === "on" ? t("secPhoneOnTitle") : t("secPhoneOffTitle")}
      subtitle={mode === "on" ? t("secPhoneOnBody") : t("secPhoneOffBody")}
      onClose={send.isPending || verify.isPending ? () => undefined : reset}
    >
      <View className="gap-3.5 pb-4">
        {codes ? (
          <>
            <Text className="font-sans text-[14px] text-text2">{t("saveRecoveryCodesHint")}</Text>
            <Text selectable style={{ writingDirection: "ltr" }} className="rounded-field bg-field p-3.5 font-num text-[14px] leading-[24px] text-ink">
              {codes.join("\n")}
            </Text>
            <SazButton variant="outline" label={t("twoFactorCopyCodes")} onPress={() => void Share.share({ message: codes.join("\n") })} />
            <SazButton label={t("twoFactorCodesSaved")} onPress={reset} />
          </>
        ) : (
          <>
            <PasswordField label={t("password")} placeholder={t("twoFactorPasswordFor")} value={password} onChangeText={setPassword} />
            {mode === "on" ? (
              <>
                <LabeledField label={t("secPhoneNumber")} value={phone} onChangeText={setPhone} keyboardType="phone-pad" ltr placeholder="+964…" />
                <Text className="font-sans text-[12.5px] text-muted">{t("secPhoneNumberHelp")}</Text>
              </>
            ) : null}
            {channels.length > 1 ? (
              <View className="gap-1.5">
                <Text className="font-sans-medium text-[13.5px] text-text2">{t("secPhoneChannel")}</Text>
                <View className="flex-row gap-2">
                  {channels.map((c) => (
                    <Chip key={c} label={c === "whatsapp" ? t("secPhoneWhatsapp") : t("secPhoneSms")} selected={channel === c} onPress={() => setChannel(c)} />
                  ))}
                </View>
              </View>
            ) : null}
            <SazButton
              variant={sent ? "outline" : "primary"}
              label={sent ? t("secPhoneResend") : t("secPhoneSend")}
              loading={send.isPending}
              disabled={!password || (mode === "on" && phone.trim().length < 7)}
              onPress={() => send.mutate()}
            />
            {sent ? (
              <>
                <LabeledField label={t("secPhoneVerifyTitle")} placeholder={t("secPhoneCodeHint")} value={code} onChangeText={setCode} keyboardType="number-pad" ltr />
                <SazButton
                  label={mode === "on" ? t("secPhoneVerify") : t("secPhoneOffConfirm")}
                  loading={verify.isPending}
                  disabled={code.length < 6}
                  onPress={() => verify.mutate()}
                />
              </>
            ) : null}
          </>
        )}
      </View>
    </AppSheet>
  );
}

export function SecurityScreen() {
  const { t } = useTranslation();
  const user = useSessionStore((s) => s.user);
  const query = useSettingsQuery("security", settingsApi.securityOverview);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [phoneMode, setPhoneMode] = useState<PhoneMode>(null);

  return (
    <SettingsPage title={t("setSecurity")}>
      <QueryBoundary query={query} skeleton={<SkeletonWorkspaceList rows={4} />}>
        {(data) => {
          const channels = data.phone_factor?.channels ?? [];
          const phoneOn = data.two_factor_method === "phone";
          const appOn = data.two_factor_method === "totp";
          return (
            <>
              <SectionLabel text={t("secLoginSection")} />
              <RowGroup>
                <ListRow
                  title={data.has_password ? t("changePassword") : t("secSetPassword")}
                  subtitle={data.has_password ? t("secPasswordSub") : t("secPasswordSetSub")}
                  chevron
                  onPress={() => setPasswordOpen(true)}
                />
                {data.can_manage_two_factor ? (
                  <ListRow
                    title={t("twoFactor")}
                    subtitle={t("secTwoFactorSub")}
                    trailing={<Pill label={appOn ? t("profileStatusOn") : t("secRecommended")} tone={appOn ? "success" : "warning"} />}
                    chevron
                    onPress={open("/(app)/security")}
                  />
                ) : null}
                {data.can_manage_two_factor && channels.length > 0 ? (
                  <ListRow
                    title={t("secPhoneTitle")}
                    subtitle={appOn ? t("secPhoneBlocked") : data.phone_factor?.masked_phone ?? t("secPhoneSub")}
                    trailing={phoneOn ? <Pill label={t("profileStatusOn")} tone="success" /> : undefined}
                    onPress={appOn ? undefined : () => setPhoneMode(phoneOn ? "off" : "on")}
                    chevron={!appOn}
                  />
                ) : null}
              </RowGroup>

              <SectionLabel text={t("secActivitySection")} />
              {data.security_logs.length === 0 ? (
                <Text className="font-sans text-[13.5px] text-muted">{t("auditEmptyTitle")}</Text>
              ) : (
                <RowGroup>
                  {data.security_logs.map((log) => (
                    <ListRow key={log.id} title={log.action} subtitle={`${log.ip_address} · ${when(log.created_at)}`} />
                  ))}
                </RowGroup>
              )}
              <PasswordSheet visible={passwordOpen} hasPassword={data.has_password && user?.has_password !== false} onClose={() => setPasswordOpen(false)} />
              <PhoneSheet mode={phoneMode} channels={channels} onClose={() => setPhoneMode(null)} />
            </>
          );
        }}
      </QueryBoundary>
    </SettingsPage>
  );
}

/* ---------------- Sessions ---------------- */

export function SessionsScreen() {
  const { t } = useTranslation();
  const user = useSessionStore((s) => s.user);
  const query = useSettingsQuery("sessions", settingsApi.sessions);
  const [target, setTarget] = useState<SessionItem | null>(null);
  const [others, setOthers] = useState(false);
  const [password, setPassword] = useState("");

  const revoke = useSettingsMutation({
    mutationFn: (s: SessionItem) => settingsApi.revokeSession(s.kind, s.id),
    invalidate: ["sessions"],
    success: t("sessionSignedOut"),
    onSuccess: () => setTarget(null),
  });
  const revokeOthers = useSettingsMutation({
    mutationFn: () => settingsApi.revokeOtherSessions(user?.has_password === false ? undefined : password),
    invalidate: ["sessions"],
    success: t("othersSignedOut"),
    onSuccess: () => {
      setOthers(false);
      setPassword("");
    },
  });
  useBlockBackNavigation(revoke.isPending || revokeOthers.isPending);

  return (
    <SettingsPage title={t("setSessions")}>
      <QueryBoundary query={query} skeleton={<SkeletonWorkspaceList rows={4} />}>
        {(sessions) => (
          <>
            <RowGroup>
              {sessions.map((s) => (
                <ListRow
                  key={`${s.kind}-${s.id}`}
                  title={s.is_current ? `${s.device} · ${t("thisDevice")}` : s.device}
                  subtitle={[s.ip_address, s.is_current ? t("activeNow") : when(s.last_active)].filter(Boolean).join(" · ")}
                  trailing={s.is_current ? <Pill label={t("current")} tone="success" /> : undefined}
                  onPress={s.is_current ? undefined : () => setTarget(s)}
                />
              ))}
            </RowGroup>
            {sessions.some((s) => !s.is_current) ? (
              <SazButton variant="outline" label={t("signOutOthers")} onPress={() => setOthers(true)} />
            ) : null}
          </>
        )}
      </QueryBoundary>
      <ConfirmSheet
        visible={target !== null}
        title={t("secSignOutTitle", { device: target?.device ?? "" })}
        body={t("secSignOutBody")}
        confirmLabel={t("signOut")}
        destructive
        loading={revoke.isPending}
        onConfirm={() => target && revoke.mutate(target)}
        onClose={() => setTarget(null)}
      />
      <ConfirmSheet
        visible={others}
        title={t("secOthersTitle")}
        body={t("secOthersBody")}
        confirmLabel={t("signOutOthers")}
        destructive
        loading={revokeOthers.isPending}
        onConfirm={() => (user?.has_password === false || password) && revokeOthers.mutate()}
        onClose={() => setOthers(false)}
      >
        {user?.has_password === false ? null : (
          <PasswordField label={t("password")} placeholder={t("twoFactorPasswordFor")} value={password} onChangeText={setPassword} />
        )}
      </ConfirmSheet>
    </SettingsPage>
  );
}

/* ---------------- Security center (owner) ---------------- */

function OwnerOnly() {
  const { t } = useTranslation();
  return <EmptyState title={t("secOwnerOnly")} body={t("secOwnerOnlyBody")} />;
}

export function SecurityCenterScreen() {
  const { t } = useTranslation();
  const user = useSessionStore((s) => s.user);
  const isOwner = user?.workspace_role === "owner";
  const query = useSettingsQuery("securityCenter", settingsApi.securityCenter, isOwner);
  const [hours, setHours] = useState(24);
  const [revokeOpen, setRevokeOpen] = useState(false);

  const grant = useSettingsMutation({
    mutationFn: (h: number) => settingsApi.grantSupportAccess(h),
    invalidate: ["securityCenter"],
    success: t("secSupportGranted"),
  });
  const revoke = useSettingsMutation({
    mutationFn: () => settingsApi.revokeSupportAccess(),
    invalidate: ["securityCenter"],
    success: t("secSupportRevoked"),
    onSuccess: () => setRevokeOpen(false),
  });

  if (!isOwner) {
    return (
      <SettingsPage title={t("xSecTitle")}>
        <OwnerOnly />
      </SettingsPage>
    );
  }

  return (
    <SettingsPage title={t("xSecTitle")}>
      <QueryBoundary query={query} skeleton={<SkeletonWorkspaceList rows={5} />}>
        {(d) => {
          const support = d.support_access;
          const active = support?.has_active_access === true;
          return (
            <>
              <GlassSurface variant="card" className="flex-row flex-wrap justify-around gap-y-3 p-4">
                {[
                  [d.counts?.active_sessions ?? 0, t("xSecSessions")],
                  [d.counts?.team_members ?? 0, t("xSecMembers")],
                  [d.counts?.api_keys ?? 0, t("xSecKeys")],
                  [d.counts?.webhooks ?? 0, t("xSecHooks")],
                ].map(([value, label]) => (
                  <View key={String(label)} className="w-1/2 items-center gap-0.5">
                    <Text style={{ fontVariant: ["tabular-nums"] }} className="font-num-semibold text-[20px] text-ink">{value}</Text>
                    <Text className="font-sans text-[12.5px] text-muted">{label}</Text>
                  </View>
                ))}
              </GlassSurface>

              {user?.two_factor ? null : (
                <ListRow title={t("secCenterTwoFactorTitle")} subtitle={t("secCenterTwoFactorBody")} chevron onPress={open("/(app)/security")} />
              )}

              <SectionLabel text={t("xSecSupport")} />
              <GlassSurface variant="card" className="gap-3 p-4">
                <View className="flex-row items-center justify-between">
                  <Text className="flex-1 font-sans text-[13.5px] leading-[20px] text-muted">{t("xSecSupportSub")}</Text>
                  <Pill label={active ? t("secSupportActive") : t("xSecDisabled")} tone={active ? "success" : "neutral"} />
                </View>
                {support?.has_pending_request ? (
                  <Text className="font-sans-medium text-[14px] text-ink">
                    {t("secSupportRequest", { name: support.requested_by?.name ?? "" })}
                  </Text>
                ) : null}
                {active ? (
                  <>
                    <Text className="font-sans text-[13.5px] text-muted">
                      {t("secSupportRemaining")}: {Math.ceil((support?.remaining_seconds ?? 0) / 3600)}h
                    </Text>
                    <SazButton variant="outline" label={t("xSecRevoke")} onPress={() => setRevokeOpen(true)} />
                  </>
                ) : (
                  <>
                    <View className="flex-row flex-wrap gap-2">
                      <Chip label={t("xSec2h")} selected={hours === 2} onPress={() => setHours(2)} />
                      <Chip label={t("xSec24h")} selected={hours === 24} onPress={() => setHours(24)} />
                      <Chip label={t("xSec7d")} selected={hours === 168} onPress={() => setHours(168)} />
                    </View>
                    <SazButton label={t("xSecGrant")} loading={grant.isPending} onPress={() => grant.mutate(hours)} />
                  </>
                )}
              </GlassSurface>

              <SectionLabel text={t("secSessionsSection")} />
              <RowGroup>
                {d.sessions.slice(0, 5).map((s) => (
                  <ListRow key={`${s.kind}-${s.id}`} title={s.device} subtitle={s.ip_address ?? undefined} trailing={s.is_current ? <Pill label={t("current")} tone="success" /> : undefined} />
                ))}
                <ListRow title={t("secSeeAllSessions")} chevron onPress={open("/(app)/settings/sessions")} />
              </RowGroup>

              <SectionLabel text={t("secActivitySection")} />
              <RowGroup>
                {d.recent_activity.slice(0, 5).map((a) => (
                  <ListRow key={a.id} title={a.action} subtitle={`${a.actor?.name ?? ""} · ${when(a.created_at)}`} />
                ))}
                <ListRow title={t("xAuditTitle")} chevron onPress={open("/(app)/settings/audit-logs")} />
              </RowGroup>

              <SectionLabel text={t("secTeamAccess")} />
              <RowGroup>
                {d.members.map((m) => (
                  <ListRow key={m.email} title={m.name} subtitle={m.email} trailing={<Pill label={m.role} />} />
                ))}
                <ListRow title={t("setTeam")} chevron onPress={open("/(app)/settings/team")} />
              </RowGroup>
            </>
          );
        }}
      </QueryBoundary>
      <ConfirmSheet
        visible={revokeOpen}
        title={t("xSecRevoke")}
        body={t("secRevokeBody")}
        confirmLabel={t("xSecRevoke")}
        destructive
        loading={revoke.isPending}
        onConfirm={() => revoke.mutate()}
        onClose={() => setRevokeOpen(false)}
      />
    </SettingsPage>
  );
}

/* ---------------- Audit logs (owner) ---------------- */

const CATEGORIES: [string, string][] = [
  ["", "xAll"],
  ["settings", "xAuditSettings"],
  ["login", "xAuditLogins"],
  ["billing", "auditBilling"],
];

export function AuditLogsScreen() {
  const { t } = useTranslation();
  const user = useSessionStore((s) => s.user);
  const isOwner = user?.workspace_role === "owner";
  const [action, setAction] = useState("");
  const [actor, setActor] = useState<number | undefined>();
  const [search, setSearch] = useState("");
  const [applied, setApplied] = useState("");
  const [detail, setDetail] = useState<AuditEntry | null>(null);

  const filters: AuditFilters = { action: action || undefined, userId: actor, search: applied };
  const query = useInfiniteQuery({
    queryKey: [...settingsKey(user?.workspace_id, "audit"), filters],
    queryFn: ({ pageParam }) => settingsApi.auditLogs(filters, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.meta?.next_cursor ?? undefined,
    enabled: isOwner,
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
  });
  const exporter = useSettingsMutation({
    mutationFn: () => settingsApi.exportAuditLogs(filters),
    onSuccess: (json) => void Share.share({ message: json }),
  });

  if (!isOwner) {
    return (
      <SettingsPage title={t("xAuditTitle")}>
        <OwnerOnly />
      </SettingsPage>
    );
  }

  const first = query.data?.pages[0];
  const logs = query.data?.pages.flatMap((p) => p.data) ?? [];

  return (
    <SettingsPage title={t("xAuditTitle")}>
      {first ? (
        <GlassSurface variant="card" className="flex-row justify-around p-4">
          {[
            [first.stats?.total_30d ?? 0, t("auditStatEvents")],
            [first.stats?.config_changes ?? 0, t("auditStatConfig")],
            [first.stats?.security_alerts ?? 0, t("auditStatAlerts")],
          ].map(([value, label]) => (
            <View key={String(label)} className="items-center gap-0.5">
              <Text style={{ fontVariant: ["tabular-nums"] }} className="font-num-semibold text-[20px] text-ink">{value}</Text>
              <Text className="font-sans text-[12.5px] text-muted">{label}</Text>
            </View>
          ))}
        </GlassSurface>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        {CATEGORIES.map(([value, label]) => (
          <Chip key={value} label={t(label)} selected={action === value} onPress={() => setAction(value)} />
        ))}
      </View>
      {first && first.actors.length > 0 ? (
        <PickerField<string>
          label={t("auditActorTitle")}
          value={actor == null ? "" : String(actor)}
          options={[{ value: "", label: t("auditAllActors") }, ...first.actors.map((a) => ({ value: String(a.id), label: a.name }))]}
          onChange={(v) => setActor(v === "" ? undefined : Number(v))}
        />
      ) : null}
      <LabeledField
        label={t("search")}
        placeholder={t("auditSearchHint")}
        value={search}
        onChangeText={setSearch}
        onSubmitEditing={() => setApplied(search)}
        returnKeyType="search"
      />
      {query.isPending ? (
        <SkeletonWorkspaceList rows={5} />
      ) : query.isError ? (
        <SazButton variant="outline" label={t("retry")} onPress={() => void query.refetch()} />
      ) : logs.length === 0 ? (
        <EmptyState title={t("auditEmptyTitle")} body={t("auditEmptyBody")} />
      ) : (
        <>
          <RowGroup>
            {logs.map((log) => (
              <ListRow key={log.id} title={log.action} subtitle={`${log.actor?.name ?? ""} · ${when(log.created_at)}`} chevron onPress={() => setDetail(log)} />
            ))}
          </RowGroup>
          {query.hasNextPage ? (
            <SazButton variant="outline" label={t("loadMore")} loading={query.isFetchingNextPage} onPress={() => void query.fetchNextPage()} />
          ) : null}
        </>
      )}
      <SazButton variant="outline" label={t("auditExport")} loading={exporter.isPending} onPress={() => exporter.mutate()} />
      <AppSheet padded visible={detail !== null} title={detail?.action ?? ""} size="compact" onClose={() => setDetail(null)}>
        <View className="gap-2 pb-4">
          {[
            [t("auditActor"), detail?.actor?.name],
            [t("auditIp"), detail?.ip_address],
            [t("auditTime"), when(detail?.created_at)],
            [t("auditAgent"), detail?.user_agent],
          ].map(([label, value]) =>
            value ? (
              <View key={String(label)} className="gap-0.5">
                <Text className="font-sans text-[12.5px] text-muted">{label}</Text>
                <Text selectable className="font-sans text-[14px] text-ink">{value}</Text>
              </View>
            ) : null,
          )}
        </View>
      </AppSheet>
    </SettingsPage>
  );
}
