import {
  Bot,
  CheckCircle2,
  FileText,
  ImageIcon,
  MessageSquareQuote,
  Package,
  RotateCcw,
  Search,
  Sparkles,
  UserCheck,
  UserMinus,
  UserRound,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react-native";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, Image, ScrollView, Text, TextInput, View } from "react-native";
import { SkeletonList } from "@/components/ui/Skeleton";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { AppSheet } from "@/components/ui/AppSheet";
import { LabeledField } from "@/components/ui/LabeledField";
import { SazButton } from "@/components/ui/SazButton";
import { rtlInputStyle } from "@/core/ui/rtlScroll";
import { cn } from "@/core/utils/cn";
import { inboxApi } from "@/data/api/inboxApi";
import { productsApi } from "@/data/api/productsApi";
import { settingsApi } from "@/data/api/settingsApi";
import type { Product } from "@/data/models/commerce";
import type { Conversation, Gif } from "@/data/models/inbox";
import { useWorkspaceQuery } from "@/data/query/workspaceQuery";
import { Chip } from "@/features/settings/CrudScreen";
import { useThemeColors } from "@/features/settings/theme";
import { ListRow, RowGroup, SectionLabel } from "@/features/settings/ui";
import { useSessionStore } from "@/state/sessionStore";
import { useIsRtl } from "@/features/settings/ui";
import { showToast } from "@/state/toastStore";
import { formatApiError } from "@/data/api/httpClient";

function Tile({ Icon, label, onPress }: { Icon: LucideIcon; label: string; onPress: () => void }) {
  const colors = useThemeColors();
  return (
    <AnimatedPressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="w-[30%] grow items-center gap-2 rounded-card border border-border bg-surface px-2 py-4"
    >
      <View className="h-11 w-11 items-center justify-center rounded-full bg-brand-soft">
        <Icon size={20} strokeWidth={1.8} color={colors.brand} />
      </View>
      <Text numberOfLines={1} className="font-sans-semibold text-[13px] text-ink">
        {label}
      </Text>
    </AnimatedPressable>
  );
}

export type AttachChoice = "photo" | "file" | "product" | "gif" | "replies" | "draft";

export function AttachSheet({ visible, onPick, onClose }: { visible: boolean; onPick: (c: AttachChoice) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const pick = (c: AttachChoice) => () => onPick(c);
  return (
    <AppSheet padded size="compact" visible={visible} title={t("chatAttach")} onClose={onClose}>
      <View className="flex-row flex-wrap gap-2.5 pb-4">
        <Tile Icon={ImageIcon} label={t("chatAttachPhoto")} onPress={pick("photo")} />
        <Tile Icon={FileText} label={t("chatAttachFile")} onPress={pick("file")} />
        <Tile Icon={Package} label={t("chatAttachProduct")} onPress={pick("product")} />
        <Tile Icon={Sparkles} label="GIF" onPress={pick("gif")} />
        <Tile Icon={MessageSquareQuote} label={t("chatSavedReplies")} onPress={pick("replies")} />
        <Tile Icon={Bot} label={t("chatAiDraft")} onPress={pick("draft")} />
      </View>
    </AppSheet>
  );
}

/** Product picker: the photo goes out with `caption` (name, price, stock) under it. */
export function ProductSheet({
  visible,
  onPick,
  onClose,
}: {
  visible: boolean;
  onPick: (product: Product, caption: string) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const isRtl = useIsRtl();
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setQ(text.trim()), 350);
    return () => clearTimeout(timer);
  }, [text]);
  const summary = useWorkspaceQuery(["products-summary"], productsApi.summary, { enabled: visible });
  const query = useWorkspaceQuery(["chat-products", q], () => productsApi.list({ search: q }), { enabled: visible });
  const items = (query.data?.items ?? []).filter((p) => p.is_active);
  const currency = summary.data?.currency ?? "";

  const caption = (p: Product) => {
    const inStock = p.stock_quantity === null || p.stock_quantity > 0;
    return [p.name, `${p.price.toFixed(2)} ${currency}`.trim(), inStock ? t("prdInStock") : t("prdOutOfStock")].join("\n");
  };

  return (
    <AppSheet visible={visible} title={t("chatProductTitle")} onClose={onClose}>
      <View className="flex-1 gap-3 px-5 pt-3.5">
        <View className="h-11 flex-row items-center gap-2 rounded-field border border-border bg-field px-3.5">
          <Search size={17} strokeWidth={1.9} color={colors.faint} />
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={t("chatProductSearch")}
            placeholderTextColor={colors.placeholder}
            accessibilityLabel={t("chatProductSearch")}
            style={rtlInputStyle(isRtl)}
            className="flex-1 font-sans text-[15px] text-ink"
          />
        </View>
        {query.isPending ? (
          <SkeletonList rows={4} avatar />
        ) : (
          <FlatList
            data={items}
            keyExtractor={(p) => String(p.id)}
            keyboardShouldPersistTaps="handled"
            contentContainerClassName="gap-2 pb-6"
            renderItem={({ item }) => (
              <AnimatedPressable
                onPress={() => onPick(item, caption(item))}
                accessibilityRole="button"
                accessibilityLabel={item.name}
                className="min-h-[56px] flex-row items-center gap-3 rounded-field border border-border bg-surface p-2.5"
              >
                <View className="h-11 w-11 items-center justify-center overflow-hidden rounded-[10px] bg-field">
                  {item.image_url ? (
                    <Image source={{ uri: item.image_url }} className="h-full w-full" resizeMode="cover" />
                  ) : (
                    <Package size={20} strokeWidth={1.7} color={colors.faint} />
                  )}
                </View>
                <View className="flex-1">
                  <Text numberOfLines={1} className="font-sans-semibold text-[14.5px] text-ink">
                    {item.name}
                  </Text>
                  <Text className="font-num text-[13px] text-muted">{`${item.price.toFixed(2)} ${currency}`.trim()}</Text>
                </View>
              </AnimatedPressable>
            )}
            ListEmptyComponent={<Text className="py-8 text-center font-sans text-[14px] text-muted">{t("chatProductNone")}</Text>}
          />
        )}
      </View>
    </AppSheet>
  );
}

export function GifSheet({ visible, onPick, onClose }: { visible: boolean; onPick: (gif: Gif) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const isRtl = useIsRtl();
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setQ(text.trim()), 350);
    return () => clearTimeout(timer);
  }, [text]);
  const query = useWorkspaceQuery(["gifs", q], () => inboxApi.gifs(q), { enabled: visible, staleTime: 10 * 60_000 });
  const data = query.data;

  return (
    <AppSheet visible={visible} title={t("chatGifTitle")} onClose={onClose}>
      <View className="flex-1 gap-3 px-5 pt-3.5">
        <View className="h-11 flex-row items-center gap-2 rounded-field border border-border bg-field px-3.5">
          <Search size={17} strokeWidth={1.9} color={colors.faint} />
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={t("chatGifSearch")}
            placeholderTextColor={colors.placeholder}
            accessibilityLabel={t("chatGifSearch")}
            style={rtlInputStyle(isRtl)}
            className="flex-1 font-sans text-[15px] text-ink"
          />
        </View>
        {data && !data.available ? (
          <Text className="py-8 text-center font-sans text-[14px] text-muted">{t("chatGifUnavailable")}</Text>
        ) : query.isPending ? (
          <SkeletonList rows={3} avatar={false} />
        ) : (
          <FlatList
            data={data?.results ?? []}
            keyExtractor={(g) => g.id}
            numColumns={3}
            columnWrapperClassName="gap-2"
            contentContainerClassName="gap-2 pb-6"
            renderItem={({ item }) => (
              <AnimatedPressable
                onPress={() => onPick(item)}
                accessibilityRole="button"
                accessibilityLabel={item.alt || "GIF"}
                className="aspect-square flex-1 overflow-hidden rounded-[12px] bg-field"
              >
                <Image source={{ uri: item.preview }} className="h-full w-full" resizeMode="cover" />
              </AnimatedPressable>
            )}
            ListEmptyComponent={<Text className="py-8 text-center font-sans text-[14px] text-muted">{t("chatGifNone")}</Text>}
          />
        )}
      </View>
    </AppSheet>
  );
}

export function SavedRepliesSheet({ visible, onPick, onClose }: { visible: boolean; onPick: (text: string) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const query = useWorkspaceQuery(["replies-pick"], settingsApi.cannedResponses, { enabled: visible });
  const [filter, setFilter] = useState("");
  const items = (query.data?.responses ?? []).filter((r) =>
    `${r.shortcut} ${r.title} ${r.content}`.toLowerCase().includes(filter.trim().toLowerCase()),
  );
  return (
    <AppSheet visible={visible} title={t("chatSavedReplies")} onClose={onClose}>
      <View className="flex-1 gap-3 px-5 pt-3.5">
        <LabeledField label={t("chatFilterReplies")} value={filter} onChangeText={setFilter} />
        <FlatList
          data={items}
          keyExtractor={(r) => String(r.id)}
          keyboardShouldPersistTaps="handled"
          contentContainerClassName="gap-2 pb-6"
          renderItem={({ item }) => (
            <AnimatedPressable
              onPress={() => onPick(item.content)}
              accessibilityRole="button"
              accessibilityLabel={item.title || item.shortcut}
              className="gap-1 rounded-field border border-border bg-surface p-3.5"
            >
              <Text className="font-sans-semibold text-[14.5px] text-ink">
                {item.title || item.shortcut}
                {item.shortcut ? <Text className="font-num text-[12.5px] text-muted">{`  /${item.shortcut}`}</Text> : null}
              </Text>
              <Text numberOfLines={2} className="font-sans text-[13px] leading-[19px] text-muted">
                {item.content}
              </Text>
            </AnimatedPressable>
          )}
          ListEmptyComponent={
            query.isPending ? undefined : (
              <Text className="py-8 text-center font-sans text-[14px] text-muted">{t("chatNoReplies")}</Text>
            )
          }
        />
      </View>
    </AppSheet>
  );
}

const TONES = ["professional", "friendly", "concise"] as const;

export function DraftSheet({
  visible,
  conversationId,
  draft,
  onUse,
  onClose,
}: {
  visible: boolean;
  conversationId: string;
  draft: string;
  onUse: (text: string) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [tone, setTone] = useState<(typeof TONES)[number]>("professional");
  const [instruction, setInstruction] = useState("");
  const [busy, setBusy] = useState(false);

  const write = () => {
    setBusy(true);
    inboxApi
      .suggestReply(conversationId, { tone, instruction, draft })
      .then((text) => {
        onUse(text);
        setInstruction("");
      })
      .catch((e: unknown) => showToast(formatApiError(e, t), { tone: "error" }))
      .finally(() => setBusy(false));
  };

  return (
    <AppSheet
      padded
      size="compact"
      visible={visible}
      title={t("chatAiDraft")}
      subtitle={draft ? t("chatDraftImprove") : t("chatDraftNew")}
      onClose={busy ? () => undefined : onClose}
      footer={<SazButton label={t("chatDraftWrite")} loading={busy} onPress={write} />}
    >
      <View className="gap-4 pb-4">
        <View className="gap-2">
          <Text className="font-sans-medium text-[13.5px] text-text2">{t("chatDraftTone")}</Text>
          <View className="flex-row flex-wrap gap-2">
            {TONES.map((key) => (
              <Chip key={key} label={t(`chatTone_${key}`)} selected={tone === key} onPress={() => setTone(key)} />
            ))}
          </View>
        </View>
        <LabeledField
          label={t("chatDraftInstruction")}
          placeholder={t("chatDraftInstructionHint")}
          value={instruction}
          onChangeText={setInstruction}
          multiline
          className="min-h-[72px] pt-2"
        />
      </View>
    </AppSheet>
  );
}

/* ---------------- Chat actions ---------------- */

type ActionsProps = {
  visible: boolean;
  conversation: Conversation;
  busy: boolean;
  onToggleAi: () => void;
  onStatus: (status: "open" | "closed") => void;
  onAssign: (userId: number | null) => void;
  onMacro: (id: number) => void;
  onCustomer: () => void;
  onClose: () => void;
};

export function ChatActionsSheet(props: ActionsProps) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const myId = useSessionStore((s) => s.user?.id ?? null);
  const [view, setView] = useState<"main" | "assign" | "macros">("main");
  const c = props.conversation;
  const team = useWorkspaceQuery(["team-pick"], settingsApi.team, { enabled: props.visible && view === "assign" });
  const macros = useWorkspaceQuery(["macros-pick"], settingsApi.macros, { enabled: props.visible && view === "macros" });
  const close = () => {
    setView("main");
    props.onClose();
  };
  const icon = (Icon: LucideIcon, danger = false) => <Icon size={20} strokeWidth={1.75} color={danger ? colors.danger : colors.text2} />;

  return (
    <AppSheet
      padded
      visible={props.visible}
      title={view === "assign" ? t("chatAssignTeammate") : view === "macros" ? t("chatRunMacro") : t("chatActions")}
      onClose={props.busy ? () => undefined : close}
    >
      <ScrollView contentContainerClassName="gap-3 pb-4">
        {view === "main" ? (
          <>
            <RowGroup>
              <ListRow
                icon={icon(c.is_ai_handled ? UserRound : Bot)}
                title={c.is_ai_handled ? t("chatTakeOver") : t("chatHandBack")}
                subtitle={c.is_ai_handled ? t("chatTakeOverSub") : t("chatHandBackSub")}
                onPress={props.onToggleAi}
              />
              {c.status === "closed" ? (
                <ListRow icon={icon(RotateCcw)} title={t("chatReopen")} onPress={() => props.onStatus("open")} />
              ) : (
                <ListRow icon={icon(CheckCircle2)} title={t("chatCloseChat")} onPress={() => props.onStatus("closed")} />
              )}
            </RowGroup>
            <SectionLabel text={t("chatAssignment")} />
            <RowGroup>
              {c.assigned_user_id !== myId && myId !== null ? (
                <ListRow icon={icon(UserCheck)} title={t("chatAssignMe")} onPress={() => props.onAssign(myId)} />
              ) : null}
              <ListRow icon={icon(Users)} title={t("chatAssignTeammate")} chevron onPress={() => setView("assign")} />
              {c.assigned_user_id !== null ? (
                <ListRow icon={icon(UserMinus)} title={t("chatUnassign")} onPress={() => props.onAssign(null)} />
              ) : null}
            </RowGroup>
            <RowGroup>
              <ListRow icon={icon(Zap)} title={t("chatRunMacro")} chevron onPress={() => setView("macros")} />
              <ListRow icon={icon(UserRound)} title={t("chatCustomerDetails")} chevron onPress={props.onCustomer} />
            </RowGroup>
            {props.busy ? <ActivityIndicator color={colors.brand} /> : null}
          </>
        ) : view === "assign" ? (
          team.data ? (
            <RowGroup>
              {team.data.members.map((m) => (
                <ListRow
                  key={m.user_id}
                  title={m.is_current_user ? `${m.name} · ${t("chatYou")}` : m.name}
                  subtitle={m.email}
                  trailing={
                    c.assigned_user_id === m.user_id ? <CheckCircle2 size={18} strokeWidth={2} color={colors.brand} /> : undefined
                  }
                  onPress={() => props.onAssign(m.user_id)}
                />
              ))}
            </RowGroup>
          ) : team.isError ? (
            <Text className="py-6 text-center font-sans text-[14px] text-muted">{t("chatTeamUnavailable")}</Text>
          ) : (
            <SkeletonList rows={3} />
          )
        ) : macros.data ? (
          macros.data.macros.length === 0 ? (
            <Text className="py-6 text-center font-sans text-[14px] text-muted">{t("xMacroEmpty")}</Text>
          ) : (
            <RowGroup>
              {macros.data.macros.map((m) => (
                <ListRow key={m.id} icon={icon(Zap)} title={m.name} onPress={() => props.onMacro(m.id)} />
              ))}
            </RowGroup>
          )
        ) : (
          <SkeletonList rows={3} avatar={false} />
        )}
        {view !== "main" ? (
          <SazButton variant="ghost" label={t("back")} onPress={() => setView("main")} className={cn("mt-1")} />
        ) : null}
      </ScrollView>
    </AppSheet>
  );
}
