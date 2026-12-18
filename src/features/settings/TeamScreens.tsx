import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { Plus, Trash2 } from "lucide-react-native";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, Share, Text, View } from "react-native";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { AppSheet } from "@/components/ui/AppSheet";
import { editDeleteActions, SwipeRow } from "@/components/ui/SwipeRow";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { LabeledField } from "@/components/ui/LabeledField";
import { PickerField } from "@/components/ui/PickerField";
import { SazButton } from "@/components/ui/SazButton";
import { SkeletonWorkspaceList } from "@/components/ui/Skeleton";
import { settingsApi } from "@/data/api/settingsApi";
import { workspaceApi } from "@/data/api/workspaceApi";
import type { DeliveryData, TeamOverview } from "@/data/models/settings";
import { Chip, CrudScreen } from "@/features/settings/CrudScreen";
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
  ToggleRow,
} from "@/features/settings/ui";
import { useSessionStore } from "@/state/sessionStore";
import { showToast } from "@/state/toastStore";
import { metaLine } from "@/core/utils/bidi";
import { roleLabel } from "@/features/settings/roles";

type Member = TeamOverview["members"][number];
type Invitation = TeamOverview["invitations"][number];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function MemberSheet({
  member,
  data,
  onClose,
}: {
  member: Member | null;
  data: TeamOverview;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const user = useSessionStore((s) => s.user);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [picked, setPicked] = useState<string[] | null>(null);
  const [allChannels, setAllChannels] = useState(true);
  const [seed, setSeed] = useState<number | null>(null);

  if (member && seed !== member.user_id) {
    setSeed(member.user_id);
    setAllChannels(member.channel_access == null);
    setPicked(member.channel_access ?? []);
  }

  const refresh = (next: TeamOverview) =>
    queryClient.setQueryData(["settings", user?.workspace_id ?? 0, "team"], next);

  const role = useSettingsMutation({
    mutationFn: (value: string) => settingsApi.changeMemberRole(member?.user_id ?? 0, value),
    success: t("ctRoleSaved"),
    onSuccess: refresh,
  });
  const access = useSettingsMutation({
    mutationFn: () =>
      settingsApi.setMemberChannels(member?.user_id ?? 0, allChannels ? null : (picked ?? [])),
    success: t("ctAccessSaved"),
    onSuccess: (next) => {
      refresh(next);
      onClose();
    },
  });
  const remove = useSettingsMutation({
    mutationFn: () => settingsApi.removeMember(member?.user_id ?? 0),
    invalidate: ["team"],
    onSuccess: () => {
      showToast(t("ctRemoved", { name: member?.name ?? "" }), { tone: "success" });
      setConfirmRemove(false);
      onClose();
    },
  });

  const canEdit = data.permissions?.can_manage_members === true && member && !member.is_owner && !member.is_current_user;
  const channelsInvalid = !allChannels && (picked?.length ?? 0) === 0;

  return (
    <>
      <AppSheet
        padded
        visible={member !== null}
        title={member?.name ?? ""}
        subtitle={member?.email}
        onClose={onClose}
        onDelete={canEdit ? () => setConfirmRemove(true) : undefined}
        deleteLabel={t("ctRemove")}
        deleteLoading={remove.isPending}
      >
        <ScrollView contentContainerClassName="gap-4 pb-4">
          {canEdit ? (
            <>
              <View className="gap-1.5">
                <Text className="font-sans-medium text-[13.5px] text-text2">{t("ctChangeRole")}</Text>
                <View className="flex-row gap-2">
                  {(["admin", "member"] as const).map((r) => (
                    <Chip
                      key={r}
                      label={r === "admin" ? t("ctRoleAdmin") : t("ctRoleMember")}
                      selected={member?.role === r}
                      onPress={() => role.mutate(r)}
                    />
                  ))}
                </View>
              </View>
              <View className="gap-1.5">
                <Text className="font-sans-medium text-[13.5px] text-text2">
                  {t("ctChannelsFor", { name: member?.name ?? "" })}
                </Text>
                {data.channel_accounts.length === 0 ? (
                  <Text className="font-sans text-[13.5px] text-muted">{t("ctNoChannels")}</Text>
                ) : (
                  <>
                    <View className="flex-row flex-wrap gap-2">
                      <Chip label={t("ctSeesAll")} selected={allChannels} onPress={() => setAllChannels(true)} />
                      <Chip label={t("ctPickChannels")} selected={!allChannels} onPress={() => setAllChannels(false)} />
                    </View>
                    {!allChannels ? (
                      <View className="flex-row flex-wrap gap-2">
                        {data.channel_accounts.map((c) => {
                          const on = picked?.includes(c.id) ?? false;
                          return (
                            <Chip
                              key={c.id}
                              label={c.name}
                              selected={on}
                              onPress={() =>
                                setPicked((list) => (on ? (list ?? []).filter((x) => x !== c.id) : [...(list ?? []), c.id]))
                              }
                            />
                          );
                        })}
                      </View>
                    ) : null}
                    {channelsInvalid ? <Text className="font-sans text-[12.5px] text-danger">{t("ctPickOne")}</Text> : null}
                    <SazButton label={t("save")} loading={access.isPending} disabled={channelsInvalid} onPress={() => access.mutate()} />
                  </>
                )}
              </View>
            </>
          ) : (
            <Text className="font-sans text-[14px] text-muted">
              {member ? roleLabel(member.role, t) : null}
            </Text>
          )}
        </ScrollView>
      </AppSheet>
      <ConfirmSheet
        visible={confirmRemove}
        title={t("ctRemoveTitle", { name: member?.name ?? "" })}
        body={t("ctRemoveBody")}
        confirmLabel={t("ctRemove")}
        destructive
        loading={remove.isPending}
        onConfirm={() => remove.mutate()}
        onClose={() => setConfirmRemove(false)}
      />
    </>
  );
}

function InviteSheet({
  visible,
  data,
  onClose,
}: {
  visible: boolean;
  data: TeamOverview;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const user = useSessionStore((s) => s.user);
  const [raw, setRaw] = useState("");
  const [role, setRole] = useState("member");
  const [error, setError] = useState<string>();

  const send = useSettingsMutation({
    mutationFn: (emails: string[]) => settingsApi.invite(emails, role),
    onSuccess: (next, emails) => {
      queryClient.setQueryData(["settings", user?.workspace_id ?? 0, "team"], next);
      showToast(t("ctInvitesSent", { count: emails.length }), { tone: "success" });
      setRaw("");
      onClose();
    },
  });

  const submit = () => {
    const emails = [...new Set(raw.split(/[\s,;]+/).map((e) => e.trim().toLowerCase()).filter(Boolean))];
    if (emails.length === 0) return setError(t("ctInviteNone"));
    if (emails.some((e) => !EMAIL_RE.test(e))) return setError(t("errEmailInvalid"));
    if (data.team.seats_left > 0 && emails.length > data.team.seats_left) return setError(t("ctInviteSeatsFull"));
    setError(undefined);
    send.mutate(emails);
  };

  return (
    <AppSheet padded
      visible={visible}
      title={t("inviteMember")}
      subtitle={t("inviteSub")}
      onClose={send.isPending ? () => undefined : onClose}
      footer={<SazButton label={t("sendInvite")} loading={send.isPending} onPress={submit} />}
    >
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-3.5 pb-4">
        <LabeledField
          label={t("ctInviteEmails")}
          placeholder={t("ctInviteEmailsHint")}
          value={raw}
          onChangeText={(v) => {
            setRaw(v);
            setError(undefined);
          }}
          error={error}
          multiline
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          ltr
          className="min-h-[72px] pt-2"
        />
        <View className="gap-1.5">
          <Text className="font-sans-medium text-[13.5px] text-text2">{t("ctInviteRole")}</Text>
          <View className="flex-row gap-2">
            <Chip label={t("ctRoleMember")} selected={role === "member"} onPress={() => setRole("member")} />
            <Chip label={t("ctRoleAdmin")} selected={role === "admin"} onPress={() => setRole("admin")} />
          </View>
          <Text className="font-sans text-[13px] leading-[19px] text-muted">
            {role === "admin" ? t("ctRoleAdminDesc") : t("ctRoleMemberDesc")}
          </Text>
        </View>
        {data.invite_link ? (
          <ListRow
            title={t("ctInviteLink")}
            subtitle={data.invite_link}
            trailing={<Text className="font-sans-semibold text-[13.5px] text-brand-dark">{t("ctCopy")}</Text>}
            onPress={() => {
              void Share.share({ message: data.invite_link });
            }}
          />
        ) : null}
      </ScrollView>
    </AppSheet>
  );
}

function WorkspaceActions({ canRename, canDelete }: { canRename: boolean; canDelete: boolean }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const user = useSessionStore((s) => s.user);
  const setAuthenticated = useSessionStore((s) => s.setAuthenticated);
  const [dialog, setDialog] = useState<"rename" | "leave" | "delete" | null>(null);
  const [name, setName] = useState(user?.workspace_name ?? "");
  const id = user?.workspace_id ?? 0;
  const wsName = user?.workspace_name ?? "";

  const done = (next: Parameters<typeof setAuthenticated>[0], message: string) => {
    setAuthenticated(next);
    queryClient.removeQueries({ queryKey: ["settings"] });
    showToast(message, { tone: "success" });
    setDialog(null);
  };
  const rename = useSettingsMutation({
    mutationFn: () => workspaceApi.renameWorkspace(id, name.trim()),
    onSuccess: (next) => done(next, t("ctRenamed")),
  });
  const leave = useSettingsMutation({
    mutationFn: () => workspaceApi.leaveWorkspace(id),
    onSuccess: (next) => {
      done(next, t("ctLeft", { name: wsName }));
      router.replace("/(app)/(tabs)/home");
    },
  });
  const destroy = useSettingsMutation({
    mutationFn: () => workspaceApi.deleteWorkspace(id),
    onSuccess: (next) => {
      done(next, t("ctDeleted", { name: wsName }));
      router.replace("/(app)/(tabs)/home");
    },
  });

  return (
    <>
      <SectionLabel text={t("ctWorkspace")} />
      <RowGroup>
        {canRename ? <ListRow title={t("ctRename")} chevron onPress={() => setDialog("rename")} /> : null}
        <ListRow title={t("ctLeave")} danger onPress={() => setDialog("leave")} />
        {canDelete ? <ListRow title={t("ctDeleteWs")} danger onPress={() => setDialog("delete")} /> : null}
      </RowGroup>
      <ConfirmSheet
        visible={dialog === "rename"}
        title={t("ctRename")}
        confirmLabel={t("save")}
        loading={rename.isPending}
        onConfirm={() => name.trim().length >= 2 && rename.mutate()}
        onClose={() => setDialog(null)}
      >
        <LabeledField label={t("ctWorkspaceName")} value={name} onChangeText={setName} error={name.trim().length < 2 ? t("errShopName") : undefined} />
      </ConfirmSheet>
      <ConfirmSheet
        visible={dialog === "leave"}
        title={t("ctLeaveTitle", { name: wsName })}
        body={t("ctLeaveBody")}
        confirmLabel={t("ctLeave")}
        destructive
        loading={leave.isPending}
        onConfirm={() => leave.mutate()}
        onClose={() => setDialog(null)}
      />
      <ConfirmSheet
        visible={dialog === "delete"}
        title={t("ctDeleteTitle", { name: wsName })}
        body={t("ctDeleteBody")}
        confirmLabel={t("ctDeleteWs")}
        destructive
        loading={destroy.isPending}
        onConfirm={() => destroy.mutate()}
        onClose={() => setDialog(null)}
      />
    </>
  );
}

export function TeamScreen() {
  const { t } = useTranslation();
  const query = useSettingsQuery("team", settingsApi.team);
  const [tab, setTab] = useState<"members" | "invites">("members");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Member | null>(null);
  const [inviting, setInviting] = useState(false);
  const [revoking, setRevoking] = useState<Invitation | null>(null);
  const revoke = useSettingsMutation({
    mutationFn: (id: number) => settingsApi.revokeInvitation(id),
    invalidate: ["team"],
    success: t("ctRevoked"),
    onSuccess: () => setRevoking(null),
  });

  const data = query.data;
  const members = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.members ?? []).filter((m) => !q || m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q));
  }, [data, search]);

  const addButton = data?.permissions?.can_manage_members ? (
    <AnimatedPressable
      onPress={() => setInviting(true)}
      accessibilityRole="button"
      accessibilityLabel={t("inviteMember")}
      className="h-10 w-10 items-center justify-center rounded-[12px] bg-brand"
    >
      <Plus size={19} strokeWidth={2} color="#FFFFFF" />
    </AnimatedPressable>
  ) : undefined;

  return (
    <SettingsPage title={t("setTeam")} right={addButton}>
      <QueryBoundary query={query} skeleton={<SkeletonWorkspaceList rows={5} />}>
        {(team) => (
          <>
            <GlassSurface variant="card" className="gap-1.5 p-4">
              <Text className="font-sans-semibold text-[15px] text-ink">
                {t("ctSeatsUsed", { used: team.team.seats_used, limit: team.team.seat_limit })}
              </Text>
            </GlassSurface>
            <View className="flex-row gap-2">
              <Chip label={t("ctTabMembers")} selected={tab === "members"} onPress={() => setTab("members")} />
              <Chip label={`${t("ctTabInvites")} (${team.invitations.length})`} selected={tab === "invites"} onPress={() => setTab("invites")} />
            </View>
            {tab === "members" ? (
              <>
                <LabeledField label={t("ctSearchTeam")} value={search} onChangeText={setSearch} autoCapitalize="none" />
                {members.length === 0 ? (
                  <EmptyState title={t("ctNoMembers")} />
                ) : (
                  <RowGroup>
                    {members.map((m) => (
                      <ListRow
                        key={m.user_id}
                        title={m.is_current_user ? `${m.name} · ${t("ctYou")}` : m.name}
                        subtitle={`${m.email} · ${m.channel_access == null ? t("ctSeesAll") : t("ctChannelCount", { count: m.channel_access.length })}`}
                        trailing={<Pill label={roleLabel(m.role, t)} />}
                        chevron
                        onPress={() => setSelected(m)}
                      />
                    ))}
                  </RowGroup>
                )}
              </>
            ) : team.invitations.length === 0 ? (
              <EmptyState title={t("ctNoInvites")} />
            ) : (
              <RowGroup>
                {team.invitations.map((inv) => (
                  <SwipeRow
                    key={inv.id}
                    grouped
                    actions={team.permissions?.can_manage_members ? [{ key: "revoke", label: t("ctRevoke"), Icon: Trash2, tone: "danger", onPress: () => setRevoking(inv) }] : []}
                  >
                  <ListRow
                    title={inv.email}
                    subtitle={inv.inviter_name ? t("ctInvitedBy", { name: inv.inviter_name }) : roleLabel(inv.role, t)}
                    trailing={<Pill label={t("ctRevoke")} tone="warning" />}
                    onPress={team.permissions?.can_manage_members ? () => setRevoking(inv) : undefined}
                  />
                  </SwipeRow>
                ))}
              </RowGroup>
            )}
            <WorkspaceActions
              canRename={team.permissions?.can_update_team === true}
              canDelete={team.permissions?.can_delete_team === true}
            />
            <MemberSheet member={selected} data={team} onClose={() => setSelected(null)} />
            <InviteSheet visible={inviting} data={team} onClose={() => setInviting(false)} />
          </>
        )}
      </QueryBoundary>
      <ConfirmSheet
        visible={revoking !== null}
        title={t("ctRevokeTitle", { email: revoking?.email ?? "" })}
        body={t("ctRevokeBody")}
        confirmLabel={t("ctRevoke")}
        destructive
        loading={revoke.isPending}
        onConfirm={() => revoking && revoke.mutate(revoking.id)}
        onClose={() => setRevoking(null)}
      />
    </SettingsPage>
  );
}

/* ---------------- Delivery ---------------- */

type Zone = DeliveryData["zones"][number];
const QUICK_CITIES = ["xCityErbil", "xCitySulaymaniyah", "xCityDuhok", "xCityBaghdad", "xCityKirkuk", "xCityBasra"] as const;

function DeliveryHeader({ data }: { data: DeliveryData }) {
  const { t } = useTranslation();
  const [currency, setCurrency] = useState(data.currency);
  const [takesOrders, setTakesOrders] = useState(data.ai_takes_orders);
  const save = useSettingsMutation({
    mutationFn: () => settingsApi.saveDeliverySettings(currency, takesOrders),
    invalidate: ["delivery"],
    success: t("deliverySaved"),
  });
  const quick = useSettingsMutation({
    mutationFn: (name: string) => settingsApi.saveZone(null, { name, fee: 0 }),
    invalidate: ["delivery"],
    success: t("saved"),
  });
  const dirty = currency !== data.currency || takesOrders !== data.ai_takes_orders;

  return (
    <View className="gap-3">
      {!data.can_manage ? <Text className="font-sans text-[13.5px] text-muted">{t("deliveryReadOnly")}</Text> : null}
      <GlassSurface variant="card" className="gap-3.5 p-4">
        <PickerField<string>
          label={t("xCurrency")}
          value={currency}
          options={data.currencies.map((c) => ({ value: c, label: c }))}
          disabled={!data.can_manage}
          searchable
          onChange={setCurrency}
        />
        <ToggleRow title={t("xTakeOrders")} subtitle={t("xTakeOrdersSub")} value={takesOrders} disabled={!data.can_manage} onChange={setTakesOrders} />
        {data.can_manage ? (
          <SazButton label={t("save")} loading={save.isPending} disabled={!dirty} onPress={() => save.mutate()} />
        ) : null}
      </GlassSurface>
      <SectionLabel text={t("xCities")} />
      {data.can_manage ? (
        <View className="gap-1.5">
          <Text className="font-sans text-[13px] text-muted">{t("deliveryQuickAdd")}</Text>
          <View className="flex-row flex-wrap gap-2">
            {QUICK_CITIES.map((key) => {
              const label = t(key);
              return (
                <Chip
                  key={key}
                  label={label}
                  selected={data.zones.some((z) => z.name === label)}
                  onPress={() => !data.zones.some((z) => z.name === label) && quick.mutate(label)}
                />
              );
            })}
          </View>
        </View>
      ) : null}
    </View>
  );
}

export function DeliveryScreen() {
  const { t } = useTranslation();
  return (
    <CrudScreen<Zone, DeliveryData>
      title={t("xDeliveryTitle")}
      name="delivery"
      load={settingsApi.delivery}
      items={(d) => d.zones}
      canManage={(d) => d.can_manage}
      header={(d) => <DeliveryHeader data={d} />}
      describe={(z, d) => ({
        title: z.name,
        subtitle: metaLine([`${z.fee} ${d.currency}`, z.estimated_time]),
        pill: z.is_active ? undefined : { label: t("deliveryZoneOff"), tone: "warning" },
      })}
      fields={() => [
        { kind: "text", key: "name", label: t("xName"), required: true },
        { kind: "number", key: "fee", label: t("xCurrency"), required: true },
        { kind: "text", key: "time", label: t("xCityAdd") },
        { kind: "switch", key: "active", label: t("flowEnabled") },
      ]}
      initial={(z) => ({
        name: z?.name ?? "",
        fee: z ? String(z.fee) : "0",
        time: z?.estimated_time ?? "",
        active: z?.is_active ?? true,
      })}
      toBody={(v) => ({
        name: String(v.name ?? "").trim(),
        fee: Number.parseFloat(String(v.fee ?? "0")) || 0,
        estimated_time: String(v.time ?? "").trim() || null,
        is_active: v.active === true,
      })}
      save={settingsApi.saveZone}
      remove={settingsApi.deleteZone}
      copy={{
        add: t("xCityAdd"),
        edit: t("xCities"),
        empty: t("xCityEmpty"),
        emptyBody: t("xCityEmptyMsg"),
        deleteTitle: (z) => t("deleteProductTitle", { name: z.name }),
        deleteBody: t("xDeleteBody"),
      }}
    />
  );
}
