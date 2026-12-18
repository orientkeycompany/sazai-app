import * as Clipboard from "expo-clipboard";
import { Copy, Monitor, Plus, Store as StoreIcon } from "lucide-react-native";
import { memo, useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { RefreshControl, ScrollView, Text, View } from "react-native";

import { metaLine } from "@/core/utils/bidi";
import { latinDigits, latinLocale } from "@/core/utils/money";
import { usePullRefresh } from "@/core/ui/filterLoading";
import { PlanGate } from "@/components/app/PlanGate";
import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { AppSheet } from "@/components/ui/AppSheet";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { OptionPickerModal, type PickerOption } from "@/components/ui/OptionPickerModal";
import { SazButton } from "@/components/ui/SazButton";
import { SkeletonList } from "@/components/ui/Skeleton";
import { editDeleteActions, openRowMenu, RowMenuButton, SwipeRow } from "@/components/ui/SwipeRow";
import { confirmNative } from "@/core/ui/confirm";
import { timeAgo } from "@/core/utils/time";
import { storesApi } from "@/data/api/storesApi";
import { STORE_PLATFORMS, type PairCode, type Store, type StorePlatform } from "@/data/models/commerce";
import { useWorkspaceMutation, useWorkspaceQuery } from "@/data/query/workspaceQuery";
import { usePlanLocked } from "@/features/settings/hooks";
import { matchesSearch, SearchField } from "@/features/crm/ui";
import { useThemeColors } from "@/features/settings/theme";
import { EmptyState, ErrorState, ICON, ListRow, Pill, RowGroup, SectionLabel, SettingsPage, type PillTone } from "@/features/settings/ui";
import { platformLabel, StoreEditorSheet } from "@/features/stores/StoreEditorSheet";
import { showToast } from "@/state/toastStore";

function statusPill(store: Store): { key: string; tone: PillTone } {
  if (store.is_syncing) return { key: "stoSyncing", tone: "info" };
  if (store.status === "active") return { key: "stoActive", tone: "success" };
  if (store.status === "pending") return { key: "xStatusPending", tone: "warning" };
  return { key: "stoError", tone: "danger" };
}

const StoreRow = memo(function StoreRow({
  store,
  manage,
  onEdit,
  onDelete,
}: {
  store: Store;
  manage: boolean;
  onEdit: (s: Store) => void;
  onDelete: (s: Store) => void;
}) {
  const { t, i18n } = useTranslation();
  const colors = useThemeColors();
  const pill = statusPill(store);
  const actions = manage ? editDeleteActions(t, () => onEdit(store), () => onDelete(store)) : [];
  const synced = store.last_synced_at ? t("stoLastSync", { when: timeAgo(store.last_synced_at, t, i18n.language) }) : null;
  const title = store.name || platformLabel(store.platform, t);

  const body = (
    <View className="flex-row items-center gap-3 p-3.5">
      <View className="h-10 w-10 items-center justify-center rounded-xl bg-brand-soft">
        {store.platform === "bridge" ? <Monitor size={19} strokeWidth={1.75} color={colors.brand} /> : <StoreIcon size={19} strokeWidth={1.75} color={colors.brand} />}
      </View>
      <View className="flex-1 gap-0.5">
        <Text className="font-sans-semibold text-[15px] text-ink">
          {title}
        </Text>
        <Text className="font-sans text-[13px] text-muted">
          {metaLine([platformLabel(store.platform, t), store.domain, synced])}
        </Text>
      </View>
      <Pill label={t(pill.key)} tone={pill.tone} />
    </View>
  );

  return (
    <SwipeRow actions={actions}>
      <GlassSurface variant="card" className="flex-row items-center">
        <View className="flex-1">
          {manage ? (
            <AnimatedPressable
              onPress={() => onEdit(store)}
              onLongPress={() => openRowMenu(title, actions, t("cancel"))}
              accessibilityRole="button"
              accessibilityLabel={`${title}, ${t(pill.key)}`}
            >
              {body}
            </AnimatedPressable>
          ) : (
            body
          )}
        </View>
        <RowMenuButton title={title} actions={actions} />
      </GlassSurface>
    </SwipeRow>
  );
});

function PairSheet({ code, onClose }: { code: PairCode | null; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const colors = useThemeColors();
  let expires = "";
  try {
    expires = code ? latinDigits(new Intl.DateTimeFormat(latinLocale(i18n.language), { hour: "numeric", minute: "2-digit" }).format(new Date(code.expires_at))) : "";
  } catch {
    expires = code?.expires_at ?? "";
  }
  return (
    <AppSheet padded visible={code !== null} title={t("stoPairCode")} size="compact" onClose={onClose}>
      <View className="items-center gap-3 pb-6">
        <Text selectable accessibilityLabel={code?.pairing_code.split("").join(" ")} className="font-sans-bold text-[34px] tracking-[6px] text-ink">
          {code?.pairing_code}
        </Text>
        <Text className="text-center font-sans text-[13.5px] leading-[20px] text-muted">{t("stoPairExpiry", { time: expires })}</Text>
        <SazButton
          variant="outline"
          label={t("stoCopyCode")}
          icon={<Copy size={16} strokeWidth={1.9} color={colors.brand} />}
          onPress={() =>
            code && void Clipboard.setStringAsync(code.pairing_code).then(() => showToast(t("tfaCopied"), { tone: "success" }))
          }
          className="self-stretch"
        />
      </View>
    </AppSheet>
  );
}

export function StoresScreen() {
  const { t, i18n } = useTranslation();
  const colors = useThemeColors();
  const locked = usePlanLocked();
  const query = useWorkspaceQuery(["stores"], storesApi.overview, { enabled: !locked, staleTime: 30_000 });
  const { pulling, onRefresh } = usePullRefresh(query.refetch);
  const [choosing, setChoosing] = useState(false);
  const [editor, setEditor] = useState<{ platform: StorePlatform | null; store: Store | null } | null>(null);
  const [code, setCode] = useState<PairCode | null>(null);

  const pair = useWorkspaceMutation({ mutationFn: storesApi.pair, invalidate: ["stores"], onSuccess: setCode });
  const remove = useWorkspaceMutation({
    mutationFn: (s: Store) => storesApi.remove(s.id),
    invalidate: ["stores"],
    success: t("stoDisconnected"),
    onSuccess: () => setEditor(null),
  });

  const edit = useCallback((store: Store) => setEditor({ platform: null, store }), []);
  const onDelete = useCallback(
    (store: Store) =>
      void confirmNative({
        title: t("stoDisconnectTitle", { name: store.name || platformLabel(store.platform, t) }),
        message: t("stoDisconnectBody"),
        confirmLabel: t("stoDisconnect"),
        destructive: true,
      }).then((ok) => ok && remove.mutate(store)),
    [remove, t],
  );

  const platforms: PickerOption<StorePlatform>[] = STORE_PLATFORMS.map((p) => ({ value: p, label: platformLabel(p, t) }));
  const data = query.data;
  const [search, setSearch] = useState("");
  const manage = data?.can_manage ?? false;
  const refresh = () => void query.refetch();

  const addButton = manage ? (
    <AnimatedPressable
      onPress={() => setChoosing(true)}
      accessibilityRole="button"
      accessibilityLabel={t("stoAdd")}
      className="h-10 w-10 items-center justify-center rounded-[12px] bg-brand"
    >
      <Plus size={19} strokeWidth={2} color="#FFFFFF" />
    </AnimatedPressable>
  ) : undefined;

  return (
    <SettingsPage title={t("navStores")} right={addButton} scroll={false} fallback="/(app)/(tabs)/home">
      <PlanGate>
        {data ? (
          <ScrollView
            contentContainerClassName="gap-2.5 pb-12"
            refreshControl={<RefreshControl refreshing={pulling} onRefresh={onRefresh} />}
          >
            {data.stores.length ? <SearchField value={search} onChange={setSearch} placeholder={t("searchHint")} /> : null}
            {data.stores.length === 0 ? (
              <EmptyState
                title={t("stoEmptyTitle")}
                body={t("stoEmptyBody")}
                action={manage ? <SazButton label={t("stoAdd")} onPress={() => setChoosing(true)} /> : undefined}
              />
            ) : (
              data.stores.filter((s) => matchesSearch(search, s.name, s.domain, s.platform)).map((store) => <StoreRow key={store.id} store={store} manage={manage} onEdit={edit} onDelete={onDelete} />)
            )}

            {manage ? (
              <GlassSurface variant="card" className="mt-2 gap-2.5 p-4">
                <View className="flex-row items-center gap-2">
                  <Monitor {...ICON} color={colors.text2} />
                  <Text className="flex-1 font-sans-semibold text-[15px] text-ink">{t("stoBridge")}</Text>
                </View>
                <Text className="font-sans text-[13.5px] leading-[20px] text-text2">{t("stoBridgeBody")}</Text>
                <SazButton variant="outline" label={t("stoGetPairCode")} loading={pair.isPending} onPress={() => pair.mutate()} />
              </GlassSurface>
            ) : null}

            {data.logs.length > 0 ? (
              <>
                <SectionLabel text={t("stoRecentSyncs")} />
                <RowGroup>
                  {data.logs.map((log, i) => (
                    <ListRow
                      key={`${log.created_at}-${i}`}
                      title={log.name || t("navStores")}
                      subtitle={metaLine([t("stoSyncCounts", { imported: log.imported, updated: log.updated, failed: log.failed }),
                        timeAgo(log.created_at, t, i18n.language),])}
                      trailing={log.status === "failed" || log.failed > 0 ? <Pill label={t("stoSyncFailed")} tone="danger" /> : <Pill label={t("stoSyncOk")} tone="success" />}
                    />
                  ))}
                </RowGroup>
              </>
            ) : null}
          </ScrollView>
        ) : query.isError ? (
          <ErrorState onRetry={refresh} />
        ) : (
          <SkeletonList rows={4} />
        )}
      </PlanGate>

      <OptionPickerModal
        visible={choosing}
        title={t("stoChoosePlatform")}
        options={platforms}
        onSelect={(o) => {
          setChoosing(false);
          // Let the picker finish closing before the editor sheet opens.
          setTimeout(() => setEditor({ platform: o.value, store: null }), 250);
        }}
        onClose={() => setChoosing(false)}
      />
      <StoreEditorSheet
        visible={editor !== null}
        platform={editor?.platform ?? null}
        store={editor?.store ?? null}
        onClose={() => setEditor(null)}
        onDelete={onDelete}
      />
      <PairSheet code={code} onClose={() => setCode(null)} />
    </SettingsPage>
  );
}
