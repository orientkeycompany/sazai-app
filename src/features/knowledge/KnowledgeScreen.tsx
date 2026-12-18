import * as DocumentPicker from "expo-document-picker";
import { FileText, Plus } from "lucide-react-native";
import { memo, useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { FlatList, RefreshControl, ScrollView, Text, View } from "react-native";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { AppSheet } from "@/components/ui/AppSheet";
import { FilterChips } from "@/components/ui/FilterChips";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { LabeledField } from "@/components/ui/LabeledField";
import { SazButton } from "@/components/ui/SazButton";
import { ListFooterSkeleton, SkeletonList } from "@/components/ui/Skeleton";
import { metaLine } from "@/core/utils/bidi";
import { usePullRefresh } from "@/core/ui/filterLoading";
import { editDeleteActions, RowMenuButton, SwipeRow } from "@/components/ui/SwipeRow";
import { confirmNative } from "@/core/ui/confirm";
import { timeAgo } from "@/core/utils/time";
import { knowledgeApi, type KnowledgeInput, type KnowledgePage } from "@/data/api/aiApi";
import type { UploadFile } from "@/data/api/inboxApi";
import { KNOWLEDGE_FILE_TYPES, knowledgePollInterval, type KnowledgeDoc } from "@/data/models/ai";
import { useWorkspaceInfinite, useWorkspaceMutation } from "@/data/query/workspaceQuery";
import { matchesSearch, SearchField } from "@/features/crm/ui";
import { useThemeColors } from "@/features/settings/theme";
import { EmptyState, ErrorState, Pill, SettingsPage, type PillTone } from "@/features/settings/ui";
import { showToast } from "@/state/toastStore";

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const STATUS: Record<string, { key: string; tone: PillTone }> = {
  ready: { key: "knReady", tone: "success" },
  pending: { key: "knPending", tone: "warning" },
  processing: { key: "knProcessing", tone: "info" },
  failed: { key: "knFailed", tone: "danger" },
};
type Kind = KnowledgeInput["kind"];
const KINDS: Kind[] = ["text", "faq", "url", "file"];
const KIND_LABEL: Record<Kind, string> = { text: "knKindText", faq: "knKindFaq", url: "knKindUrl", file: "knKindFile" };

/** What the list says a source is: the link for a web page, the format for a file, else the kind's name. */
function sourceLabel(doc: Pick<KnowledgeDoc, "source_type" | "source_url">, t: TFunction): string {
  if (doc.source_url) return doc.source_url;
  if (doc.source_type === "raw_text") return t(KIND_LABEL.text);
  if (doc.source_type === "faq") return t(KIND_LABEL.faq);
  if (doc.source_type === "url") return t(KIND_LABEL.url);
  return doc.source_type.toUpperCase();
}

const DocRow = memo(function DocRow({ item, manage, onDelete }: { item: KnowledgeDoc; manage: boolean; onDelete: (d: KnowledgeDoc) => void }) {
  const { t, i18n } = useTranslation();
  const colors = useThemeColors();
  const status = STATUS[item.status] ?? STATUS.pending;
  const meta = metaLine([sourceLabel(item, t), item.chunks_count ? t("knChunks", { count: item.chunks_count }) : null, timeAgo(item.created_at, t, i18n.language)]);
  const actions = manage ? editDeleteActions(t, undefined, () => onDelete(item)) : [];
  return (
    <SwipeRow actions={actions}>
    <GlassSurface variant="card" className="flex-row items-center gap-3 p-3">
      <View className="h-10 w-10 items-center justify-center rounded-xl bg-brand-soft">
        <FileText size={18} strokeWidth={1.8} color={colors.brand} />
      </View>
      <View className="flex-1 gap-0.5">
        <Text className="font-sans-semibold text-[15px] text-ink">
          {item.title}
        </Text>
        <Text className="font-sans text-[13px] text-muted">
          {meta}
        </Text>
      </View>
      <Pill label={t(status.key)} tone={status.tone} />
      <RowMenuButton title={item.title} actions={actions} />
    </GlassSurface>
    </SwipeRow>
  );
});

function Separator() {
  return <View className="h-2.5" />;
}

function AddSourceSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const [kind, setKind] = useState<Kind>("text");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [file, setFile] = useState<(UploadFile & { sourceType: string }) | null>(null);

  const create = useWorkspaceMutation({
    mutationFn: (input: KnowledgeInput) => knowledgeApi.create(input),
    invalidate: ["knowledge"],
    success: t("knAdded"),
    onSuccess: () => {
      setTitle("");
      setBody("");
      setFile(null);
      onClose();
    },
  });

  const pick = async () => {
    const picked = await DocumentPicker.getDocumentAsync({ type: "*/*", copyToCacheDirectory: true });
    const asset = picked.canceled ? null : picked.assets[0];
    if (!asset) return;
    const ext = asset.name.split(".").pop()?.toLowerCase() ?? "";
    if (!(KNOWLEDGE_FILE_TYPES as readonly string[]).includes(ext)) return showToast(t("knFileType"), { tone: "error" });
    if (asset.size && asset.size > MAX_FILE_BYTES) return showToast(t("knFileTooBig"), { tone: "error" });
    setFile({ uri: asset.uri, name: asset.name, type: asset.mimeType ?? "application/octet-stream", sourceType: ext });
    if (!title.trim()) setTitle(asset.name.replace(/\.[^.]+$/, ""));
  };

  const text = body.trim();
  const valid =
    title.trim().length > 0 &&
    (kind === "file" ? file !== null : kind === "url" ? /^https?:\/\/\S+\.\S+/i.test(text) : text.length >= 5);

  const submit = () => {
    const name = title.trim();
    if (kind === "file" && file) create.mutate({ kind, title: name, file, sourceType: file.sourceType });
    else if (kind === "url") create.mutate({ kind, title: name, url: text });
    else if (kind === "faq") create.mutate({ kind, title: name, answer: text });
    else create.mutate({ kind: "text", title: name, content: text });
  };

  return (
    <AppSheet
      padded
      visible={visible}
      title={t("knAddSource")}
      onClose={create.isPending ? () => undefined : onClose}
      footer={<SazButton label={t("knAdd")} loading={create.isPending} disabled={!valid} onPress={submit} />}
    >
      <ScrollView contentContainerClassName="gap-4 pb-4" keyboardShouldPersistTaps="handled">
        <FilterChips chips={KINDS.map((k) => ({ key: k, label: t(KIND_LABEL[k]) }))} value={kind} onChange={setKind} maxVisible={3} />
        <LabeledField label={kind === "faq" ? t("knQuestion") : t("knTitle")} value={title} onChangeText={setTitle} maxLength={255} />
        {kind === "file" ? (
          <View className="gap-2">
            <SazButton variant="outline" label={file ? file.name : t("knPickFile")} onPress={() => void pick()} />
            <Text className="font-sans text-[12.5px] text-muted">{t("knFileHint")}</Text>
          </View>
        ) : kind === "url" ? (
          <LabeledField label={t("knUrl")} value={body} onChangeText={setBody} ltr autoCapitalize="none" keyboardType="url" placeholder="https://" />
        ) : (
          <LabeledField
            label={kind === "faq" ? t("knAnswer") : t("knContent")}
            value={body}
            onChangeText={setBody}
            multiline
            className="min-h-[140px] pt-2"
          />
        )}
      </ScrollView>
    </AppSheet>
  );
}

export function KnowledgeScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const [adding, setAdding] = useState(false);
  const query = useWorkspaceInfinite<KnowledgePage>(["knowledge"], (cursor) => knowledgeApi.list(cursor), {
    staleTime: 60_000,
    refetchInterval: (data) => knowledgePollInterval(data?.pages),
  });
  const { pulling, onRefresh } = usePullRefresh(query.refetch);
  const first = query.data?.pages[0];
  const [search, setSearch] = useState("");
  const allItems = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);
  const items = useMemo(() => allItems.filter((d) => matchesSearch(search, d.title, d.source_url, d.source_type)), [allItems, search]);
  const manage = first?.canManage ?? false;
  const full = first?.limit != null && first.used >= first.limit;

  const remove = useWorkspaceMutation({
    mutationFn: (d: KnowledgeDoc) => knowledgeApi.remove(d.id),
    invalidate: ["knowledge"],
    success: t("knDeleted"),
  });
  const onDelete = useCallback(
    async (d: KnowledgeDoc) => {
      const ok = await confirmNative({ title: t("knDeleteTitle", { name: d.title }), message: t("knDeleteBody"), confirmLabel: t("delete"), destructive: true });
      if (ok) remove.mutate(d);
    },
    [remove, t],
  );
  const onDeletePress = useCallback((d: KnowledgeDoc) => void onDelete(d), [onDelete]);
  const renderItem = useCallback(({ item }: { item: KnowledgeDoc }) => <DocRow item={item} manage={manage} onDelete={onDeletePress} />, [manage, onDeletePress]);
  const onEnd = useCallback(() => {
    if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
  }, [query]);
  const open = () => (full ? showToast(t("knLimitReached"), { tone: "error" }) : setAdding(true));

  const right = manage ? (
    <AnimatedPressable onPress={open} accessibilityRole="button" accessibilityLabel={t("knAddSource")} className="h-10 w-10 items-center justify-center rounded-[12px] bg-brand">
      <Plus size={19} strokeWidth={2} color="#FFFFFF" />
    </AnimatedPressable>
  ) : undefined;

  return (
    <SettingsPage title={t("navKnowledge")} right={right} scroll={false} fallback="/(app)/(tabs)/home">
      {first ? (
        <Text className="pb-3 font-sans text-[13px] text-muted">
          {first.limit != null ? t("knUsage", { used: first.used, limit: first.limit }) : t("knUsageUnlimited", { count: first.used })}
        </Text>
      ) : null}
      {allItems.length ? (
        <View className="pb-3">
          <SearchField value={search} onChange={setSearch} placeholder={t("searchHint")} />
        </View>
      ) : null}
      {query.data ? (
        <FlatList
          data={items}
          keyboardDismissMode="on-drag"
          keyExtractor={(d) => d.id}
          renderItem={renderItem}
          ItemSeparatorComponent={Separator}
          onEndReached={onEnd}
          onEndReachedThreshold={0.4}
          contentContainerClassName="pb-12"
          refreshControl={<RefreshControl refreshing={pulling} onRefresh={onRefresh} tintColor={colors.brand} colors={[colors.brand]} />}
          ListEmptyComponent={
            <EmptyState title={t("knEmptyTitle")} body={t("knEmptyBody")} action={manage ? <SazButton label={t("knAddSource")} onPress={open} /> : undefined} />
          }
          ListFooterComponent={query.isFetchingNextPage ? <ListFooterSkeleton avatar={false} /> : undefined}
        />
      ) : query.isError ? (
        <ErrorState onRetry={() => void query.refetch()} />
      ) : (
        <SkeletonList rows={6} />
      )}
      <AddSourceSheet visible={adding} onClose={() => setAdding(false)} />
    </SettingsPage>
  );
}
