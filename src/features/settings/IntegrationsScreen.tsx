import { Plus, Trash2 } from "lucide-react-native";
import { useThemeColors } from "@/features/settings/theme";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, Share, Text, View } from "react-native";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { AppSheet } from "@/components/ui/AppSheet";
import { editDeleteActions, SwipeRow } from "@/components/ui/SwipeRow";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { LabeledField } from "@/components/ui/LabeledField";
import { SazButton } from "@/components/ui/SazButton";
import { SkeletonWorkspaceList } from "@/components/ui/Skeleton";
import { settingsApi } from "@/data/api/settingsApi";
import type { ApiKeyItem, IntegrationsData, WebhookItem } from "@/data/models/settings";
import { Chip } from "@/features/settings/CrudScreen";
import {
  usePlanLocked,
  useSettingsMutation,
  useSettingsQuery,
} from "@/features/settings/hooks";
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
import { router } from "expo-router";
import { showToast } from "@/state/toastStore";

type Sheet = "key" | "hook" | null;

export function IntegrationsScreen() {
  const { t } = useTranslation();
  const locked = usePlanLocked();
  const query = useSettingsQuery("integrations", settingsApi.integrations, !locked);

  const [sheet, setSheet] = useState<Sheet>(null);
  const [keyName, setKeyName] = useState("");
  const [created, setCreated] = useState<string | null>(null);
  const [revoking, setRevoking] = useState<ApiKeyItem | null>(null);
  const [editing, setEditing] = useState<WebhookItem | null>(null);
  const [hook, setHook] = useState({ name: "", url: "", events: [] as string[], active: true });
  const [hookErrors, setHookErrors] = useState<{ name?: string; url?: string }>({});
  const [deleting, setDeleting] = useState<WebhookItem | null>(null);

  const createKey = useSettingsMutation({
    mutationFn: () => settingsApi.createApiKey(keyName.trim()),
    invalidate: ["integrations"],
    onSuccess: (result) => {
      setSheet(null);
      setKeyName("");
      setCreated(result.plain_text_token);
    },
  });
  const revokeKey = useSettingsMutation({
    mutationFn: (id: number) => settingsApi.revokeApiKey(id),
    invalidate: ["integrations"],
    onSuccess: () => setRevoking(null),
  });
  const saveHook = useSettingsMutation({
    mutationFn: () =>
      settingsApi.saveWebhook(editing?.id ?? null, {
        name: hook.name.trim(),
        url: hook.url.trim(),
        events: hook.events,
        is_active: hook.active,
      }),
    invalidate: ["integrations"],
    success: t("saved"),
    onSuccess: () => setSheet(null),
  });
  const deleteHook = useSettingsMutation({
    mutationFn: (id: number) => settingsApi.deleteWebhook(id),
    invalidate: ["integrations"],
    success: t("deleted"),
    onSuccess: () => {
      setDeleting(null);
      setSheet(null);
    },
  });
  const testHook = useSettingsMutation({
    mutationFn: (id: number) => settingsApi.testWebhook(id),
    invalidate: ["integrations"],
    onSuccess: (result) =>
      showToast(
        result.status === "success"
          ? t("intTestOk", { status: result.http_status ?? 200 })
          : t("intTestFail", { reason: result.error_message ?? result.status }),
        { tone: result.status === "success" ? "success" : "error" },
      ),
  });

  const openHook = (item: WebhookItem | null, data: IntegrationsData) => {
    setEditing(item);
    setHook({
      name: item?.name ?? "",
      url: item?.url ?? "",
      events: item?.events ?? data.supported_events,
      active: item?.is_active ?? true,
    });
    setHookErrors({});
    setSheet("hook");
  };

  const submitHook = () => {
    const errors: { name?: string; url?: string } = {};
    if (hook.name.trim().length < 2) errors.name = t("errRequired");
    if (!/^https:\/\/\S+$/i.test(hook.url.trim())) errors.url = t("xHookHttps");
    setHookErrors(errors);
    if (!errors.name && !errors.url) saveHook.mutate();
  };

  if (locked) {
    return (
      <SettingsPage title={t("xApiTitle")}>
        <EmptyState
          title={t("inbLockedTitle")}
          body={t("inbLockedBody")}
          action={<SazButton label={t("setSubscription")} onPress={() => router.push("/(app)/settings/billing")} />}
        />
      </SettingsPage>
    );
  }

  const data = query.data;
  return (
    <SettingsPage title={t("xApiTitle")}>
      <QueryBoundary query={query} skeleton={<SkeletonWorkspaceList rows={5} />}>
        {(d) => (
          <>
            <GlassSurface variant="card" className="flex-row flex-wrap justify-around gap-y-3 p-4">
              <Stat value={d.summary?.active_keys ?? 0} label={t("intActiveKeys")} />
              <Stat value={d.summary?.active_webhooks ?? 0} label={t("intActiveHooks")} />
              <Stat value={`${Math.round(d.summary?.delivery_success_rate ?? 100)}%`} label={t("intSuccessRate")} />
              <Stat value={d.channels_count} label={t("intChannels")} />
            </GlassSurface>

            <View className="flex-row items-center justify-between">
              <SectionLabel text={t("xApiKeys")} />
              {d.can_manage ? <AddButton label={t("xApiNewKey")} onPress={() => setSheet("key")} /> : null}
            </View>
            {d.api_keys.length === 0 ? (
              <Text className="font-sans text-[13.5px] text-muted">{t("xApiKeyEmpty")}</Text>
            ) : (
              <RowGroup>
                {d.api_keys.map((k) => (
                  <SwipeRow
                    key={k.id}
                    grouped
                    actions={d.can_manage ? [{ key: "revoke", label: t("intRevoke"), Icon: Trash2, tone: "danger", onPress: () => setRevoking(k) }] : []}
                  >
                  <ListRow
                    title={k.name}
                    subtitle={k.masked_key}
                    trailing={d.can_manage ? <Pill label={t("intRevoke")} tone="warning" /> : undefined}
                    onPress={d.can_manage ? () => setRevoking(k) : undefined}
                  />
                  </SwipeRow>
                ))}
              </RowGroup>
            )}

            <View className="flex-row items-center justify-between">
              <SectionLabel text={t("xApiHooks")} />
              {d.can_manage ? <AddButton label={t("xApiNewHook")} onPress={() => openHook(null, d)} /> : null}
            </View>
            {d.webhooks.length === 0 ? (
              <Text className="font-sans text-[13.5px] text-muted">{t("xApiHookEmpty")}</Text>
            ) : (
              <RowGroup>
                {d.webhooks.map((w) => (
                  <SwipeRow
                    key={w.id}
                    grouped
                    actions={d.can_manage ? editDeleteActions(t, () => openHook(w, d), () => setDeleting(w)) : []}
                  >
                  <ListRow
                    title={w.name}
                    subtitle={`${w.url} · ${t("intDeliveries", { count: w.deliveries_count })}`}
                    trailing={<Pill label={w.is_active ? t("xOn") : t("xOff")} tone={w.is_active ? "success" : "neutral"} />}
                    onPress={d.can_manage ? () => openHook(w, d) : undefined}
                  />
                  </SwipeRow>
                ))}
              </RowGroup>
            )}
          </>
        )}
      </QueryBoundary>

      <AppSheet padded
        visible={sheet === "key"}
        title={t("xApiNewKey")}
        size="compact"
        onClose={createKey.isPending ? () => undefined : () => setSheet(null)}
        footer={
          <SazButton
            label={t("xApiNewKey")}
            loading={createKey.isPending}
            disabled={keyName.trim().length < 2}
            onPress={() => createKey.mutate()}
          />
        }
      >
        <LabeledField label={t("xApiKeyName")} placeholder={t("hApiKeyName")} value={keyName} onChangeText={setKeyName} />
      </AppSheet>

      <AppSheet padded
        visible={created !== null}
        title={t("xApiKeyCreated")}
        subtitle={t("xApiKeyOnce")}
        size="compact"
        onClose={() => setCreated(null)}
        footer={
          <SazButton
            label={t("xCopy")}
            onPress={() => {
              if (created) void Share.share({ message: created });
            }}
          />
        }
      >
        <Text selectable style={{ writingDirection: "ltr" }} className="rounded-field bg-field p-3.5 font-num text-[13.5px] text-ink">
          {created}
        </Text>
      </AppSheet>

      <AppSheet padded
        visible={sheet === "hook"}
        title={editing ? t("xEdit") : t("xApiNewHook")}
        onClose={saveHook.isPending ? () => undefined : () => setSheet(null)}
        onDelete={editing ? () => setDeleting(editing) : undefined}
        deleteLoading={deleteHook.isPending}
        deleteDisabled={saveHook.isPending}
        footer={<SazButton label={t("save")} loading={saveHook.isPending} onPress={submitHook} />}
      >
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-3.5 pb-4">
          <LabeledField label={t("xName")} placeholder={t("intHookNameHint")} value={hook.name} error={hookErrors.name} onChangeText={(v) => setHook((h) => ({ ...h, name: v }))} />
          <LabeledField label={t("xApiHookUrl")} placeholder={t("hHookUrl")} value={hook.url} error={hookErrors.url} onChangeText={(v) => setHook((h) => ({ ...h, url: v }))} keyboardType="url" autoCapitalize="none" autoCorrect={false} ltr />
          <View className="gap-1.5">
            <Text className="font-sans-medium text-[13.5px] text-text2">{t("intEvents")}</Text>
            <View className="flex-row flex-wrap gap-2">
              {(data?.supported_events ?? []).map((event) => {
                const on = hook.events.includes(event);
                return (
                  <Chip
                    key={event}
                    label={event}
                    selected={on}
                    onPress={() =>
                      setHook((h) => ({ ...h, events: on ? h.events.filter((e) => e !== event) : [...h.events, event] }))
                    }
                  />
                );
              })}
            </View>
          </View>
          <ToggleRow title={t("intActive")} value={hook.active} onChange={(v) => setHook((h) => ({ ...h, active: v }))} />
          {editing ? (
            <SazButton variant="outline" label={t("xHookTest")} loading={testHook.isPending} onPress={() => testHook.mutate(editing.id)} />
          ) : null}
        </ScrollView>
      </AppSheet>

      <ConfirmSheet
        visible={revoking !== null}
        title={revoking ? t("deleteProductTitle", { name: revoking.name }) : ""}
        body={t("xDeleteBody")}
        confirmLabel={t("intRevoke")}
        destructive
        loading={revokeKey.isPending}
        onConfirm={() => revoking && revokeKey.mutate(revoking.id)}
        onClose={() => setRevoking(null)}
      />
      <ConfirmSheet
        visible={deleting !== null}
        title={deleting ? t("deleteProductTitle", { name: deleting.name }) : ""}
        body={t("xDeleteBody")}
        confirmLabel={t("delete")}
        destructive
        loading={deleteHook.isPending}
        onConfirm={() => deleting && deleteHook.mutate(deleting.id)}
        onClose={() => setDeleting(null)}
      />
    </SettingsPage>
  );
}

function Stat({ value, label }: { value: number | string; label: string }) {
  return (
    <View className="w-1/2 items-center gap-0.5">
      <Text style={{ fontVariant: ["tabular-nums"] }} className="font-num-semibold text-[20px] text-ink">
        {value}
      </Text>
      <Text className="font-sans text-[12.5px] text-muted">{label}</Text>
    </View>
  );
}

function AddButton({ label, onPress }: { label: string; onPress: () => void }) {
  const colors = useThemeColors();
  return (
    <AnimatedPressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="min-h-[40px] flex-row items-center gap-1.5 px-1"
    >
      <Plus size={16} strokeWidth={2} color={colors["brand-dark"]} />
      <Text className="font-sans-semibold text-[13.5px] text-brand-dark">{label}</Text>
    </AnimatedPressable>
  );
}
