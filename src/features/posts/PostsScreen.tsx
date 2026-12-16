import { ImageIcon, MessageSquareText, RefreshCw } from "lucide-react-native";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, Image, RefreshControl, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { PlanGate } from "@/components/app/PlanGate";
import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { AppSheet } from "@/components/ui/AppSheet";
import { FilterChips } from "@/components/ui/FilterChips";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { SazButton } from "@/components/ui/SazButton";
import { SkeletonList } from "@/components/ui/Skeleton";
import { TopProgressBar } from "@/components/ui/TopProgressBar";
import { rtlInputStyle } from "@/core/ui/rtlScroll";
import { timeAgo } from "@/core/utils/time";
import { postsApi, type PostPage } from "@/data/api/crmApi";
import { POST_AUTOMATIONS, type CommentAccount, type CommentSettings, type PostAutomation, type SocialPost } from "@/data/models/crm";
import { useWorkspaceInfinite, useWorkspaceMutation, useWorkspaceQuery } from "@/data/query/workspaceQuery";
import { HeaderButton, ListFooter, ListSeparator, SearchField, useDebounced } from "@/features/crm/ui";
import { Chip } from "@/features/settings/CrudScreen";
import { usePlanLocked } from "@/features/settings/hooks";
import { useThemeColors } from "@/features/settings/theme";
import { EmptyState, ErrorState, Pill, ToggleRow, useIsRtl, type PillTone } from "@/features/settings/ui";
import { showToast } from "@/state/toastStore";
import Animated from "react-native-reanimated";
import { dockBottomPadding, useDockScroll } from "@/core/ui/dockScroll";
import { useFilterDim, usePullRefresh, useSwapSkeleton } from "@/core/ui/filterLoading";

type Filter = PostAutomation | "all";
const AUTOMATION_LABEL: Record<PostAutomation, string> = { account: "pstModeAccount", custom: "pstModeCustom", off: "pstModeOff" };
const AUTOMATION_TONE: Record<PostAutomation, PillTone> = { account: "info", custom: "success", off: "neutral" };

/** Keywords, public replies and DM fields shared by post and account comment rules. */
function CommentRulesFields({ value, onChange }: { value: CommentSettings; onChange: (next: CommentSettings) => void }) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const isRtl = useIsRtl();
  const input = "min-h-[46px] rounded-[14px] border border-border bg-field px-3.5 py-2.5 font-sans text-[15px] text-ink";
  return (
    <View className="gap-3">
      <Text className="font-sans-medium text-[13.5px] text-text2">{t("pstKeywords")}</Text>
      <TextInput
        value={value.keywords.join(", ")}
        onChangeText={(v) => onChange({ ...value, keywords: v.split(",") })}
        placeholder={t("pstKeywordsHint")}
        placeholderTextColor={colors.placeholder}
        autoCapitalize="none"
        style={rtlInputStyle(isRtl)}
        className={input}
      />
      <Text className="font-sans-medium text-[13.5px] text-text2">{t("pstPublicReplies")}</Text>
      <TextInput
        value={value.public_replies.join("\n")}
        onChangeText={(v) => onChange({ ...value, public_replies: v.split("\n") })}
        placeholder={t("pstPublicRepliesHint")}
        placeholderTextColor={colors.placeholder}
        multiline
        className={`${input} min-h-[92px]`}
        style={[rtlInputStyle(isRtl), { textAlignVertical: "top" }]}
      />
      <Text className="font-sans-medium text-[13.5px] text-text2">{t("pstDmMode")}</Text>
      <View className="flex-row flex-wrap gap-2">
        <Chip label={t("pstDmAi")} selected={value.dm_mode === "ai"} onPress={() => onChange({ ...value, dm_mode: "ai" })} />
        <Chip label={t("pstDmFixed")} selected={value.dm_mode === "fixed"} onPress={() => onChange({ ...value, dm_mode: "fixed" })} />
      </View>
      {value.dm_mode === "fixed" ? (
        <TextInput
          value={value.dm_message}
          onChangeText={(v) => onChange({ ...value, dm_message: v })}
          placeholder={t("pstDmMessageHint")}
          placeholderTextColor={colors.placeholder}
          multiline
          maxLength={1000}
          className={`${input} min-h-[92px]`}
          style={[rtlInputStyle(isRtl), { textAlignVertical: "top" }]}
        />
      ) : null}
    </View>
  );
}

function PostSheet({ post, canManage, onClose }: { post: SocialPost | null; canManage: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<PostAutomation>("account");
  const [rules, setRules] = useState<CommentSettings | null>(null);

  useEffect(() => {
    if (post) {
      setMode(post.automation);
      setRules(post.settings);
    }
  }, [post]);

  const save = useWorkspaceMutation({
    mutationFn: () => postsApi.update(post?.id ?? "", mode, rules ?? post!.settings),
    invalidate: ["posts"],
    success: t("pstSaved"),
    onSuccess: onClose,
  });
  const invalid = mode === "custom" && rules?.dm_mode === "fixed" && !rules.dm_message.trim();

  return (
    <AppSheet
      padded
      visible={post !== null}
      title={t("pstAutoReply")}
      subtitle={post?.caption ? post.caption.slice(0, 80) : undefined}
      onClose={onClose}
      footer={
        canManage ? (
          <SazButton label={t("save")} loading={save.isPending} disabled={invalid} onPress={() => save.mutate()} />
        ) : undefined
      }
    >
      <ScrollView contentContainerClassName="gap-4 pb-6" keyboardShouldPersistTaps="handled">
        <View className="flex-row flex-wrap gap-2">
          {POST_AUTOMATIONS.map((m) => (
            <Chip key={m} label={t(AUTOMATION_LABEL[m])} selected={mode === m} onPress={() => canManage && setMode(m)} />
          ))}
        </View>
        <Text className="font-sans text-[13.5px] leading-[20px] text-muted">{t(`${AUTOMATION_LABEL[mode]}Body`)}</Text>
        {mode === "custom" && rules ? <CommentRulesFields value={rules} onChange={setRules} /> : null}
      </ScrollView>
    </AppSheet>
  );
}

function AccountRulesSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const query = useWorkspaceQuery(["comment-accounts"], postsApi.accounts, { enabled: visible });
  const [account, setAccount] = useState<CommentAccount | null>(null);
  const [rules, setRules] = useState<CommentSettings | null>(null);
  const save = useWorkspaceMutation({
    mutationFn: () => postsApi.updateAccount(account?.id ?? "", rules!),
    invalidate: ["comment-accounts", "posts"],
    success: t("pstSaved"),
    onSuccess: () => setAccount(null),
  });
  const pick = (a: CommentAccount) => {
    setAccount(a);
    setRules(a.settings);
  };
  const close = () => {
    setAccount(null);
    onClose();
  };
  const canManage = query.data?.can_manage ?? false;

  return (
    <AppSheet
      padded
      visible={visible}
      title={account ? account.name : t("pstCommentRules")}
      subtitle={account ? undefined : t("pstCommentRulesBody")}
      onClose={account ? () => setAccount(null) : close}
      footer={
        account && rules && canManage ? (
          <SazButton
              label={t("save")}
              loading={save.isPending}
              disabled={rules.dm_mode === "fixed" && !rules.dm_message.trim()}
              onPress={() => save.mutate()}
            />
        ) : undefined
      }
    >
      <ScrollView contentContainerClassName="gap-3 pb-6" keyboardShouldPersistTaps="handled">
        {account && rules ? (
          <>
            <GlassSurface variant="card">
              <ToggleRow title={t("pstRulesEnabled")} value={rules.enabled} disabled={!canManage} onChange={(enabled) => setRules({ ...rules, enabled })} />
            </GlassSurface>
            {rules.enabled ? <CommentRulesFields value={rules} onChange={setRules} /> : null}
          </>
        ) : query.data ? (
          query.data.accounts.length ? (
            query.data.accounts.map((a) => (
              <AnimatedPressable key={a.id} onPress={() => pick(a)} accessibilityRole="button" accessibilityLabel={a.name}>
                <GlassSurface variant="card" className="flex-row items-center gap-3 p-3.5">
                  <View className="flex-1 gap-0.5">
                    <Text numberOfLines={1} className="font-sans-semibold text-[15px] text-ink">
                      {a.name}
                    </Text>
                    <Text className="font-sans text-[13px] capitalize text-muted">{a.channel_type}</Text>
                  </View>
                  <Pill label={t(a.settings.enabled ? "pstOn" : "pstOff")} tone={a.settings.enabled ? "success" : "neutral"} />
                </GlassSurface>
              </AnimatedPressable>
            ))
          ) : (
            <EmptyState title={t("pstNoAccounts")} body={t("pstNoAccountsBody")} />
          )
        ) : query.isError ? (
          <ErrorState onRetry={() => void query.refetch()} />
        ) : (
          <SkeletonList rows={3} />
        )}
      </ScrollView>
    </AppSheet>
  );
}

const PostRow = memo(function PostRow({ item, onOpen }: { item: SocialPost; onOpen: (p: SocialPost) => void }) {
  const { t, i18n } = useTranslation();
  const colors = useThemeColors();
  const meta = [item.posted_at ? timeAgo(item.posted_at, t, i18n.language) : null, t("pstComments", { count: item.comments_count }), item.product?.name]
    .filter(Boolean)
    .join(" · ");
  return (
    <AnimatedPressable onPress={() => onOpen(item)} accessibilityRole="button" accessibilityLabel={`${item.caption || t("pstNoCaption")}, ${t(AUTOMATION_LABEL[item.automation])}`}>
      <GlassSurface variant="card" className="flex-row items-center gap-3 p-3">
        <View className="h-14 w-14 items-center justify-center overflow-hidden rounded-xl bg-field">
          {item.thumbnail_url ? (
            <Image source={{ uri: item.thumbnail_url }} className="h-full w-full" resizeMode="cover" accessibilityIgnoresInvertColors />
          ) : (
            <ImageIcon size={20} strokeWidth={1.75} color={colors.faint} />
          )}
        </View>
        <View className="flex-1 gap-1">
          <Text numberOfLines={2} className="font-sans-medium text-[14.5px] leading-[20px] text-ink">
            {item.caption || t("pstNoCaption")}
          </Text>
          <Text numberOfLines={1} className="font-sans text-[12.5px] text-muted">
            {meta}
          </Text>
        </View>
        <Pill label={t(AUTOMATION_LABEL[item.automation])} tone={AUTOMATION_TONE[item.automation]} />
      </GlassSurface>
    </AnimatedPressable>
  );
});

export function PostsScreen() {
  const onDockScroll = useDockScroll();
  const dockInsets = useSafeAreaInsets();
  const { t } = useTranslation();
  const colors = useThemeColors();
  const locked = usePlanLocked();
  const [filter, setFilter] = useState<Filter>("all");
  const [searchText, setSearchText] = useState("");
  const search = useDebounced(searchText);
  const [open, setOpen] = useState<SocialPost | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);

  const query = useWorkspaceInfinite<PostPage>(["posts", { filter, search }], (cursor) => postsApi.list({ automation: filter, search }, cursor), {
    enabled: !locked,
    keepPrevious: true,
  });
  const { pulling, onRefresh } = usePullRefresh(query.refetch);
  const filterDim = useFilterDim(query.isPlaceholderData);
  const swapping = useSwapSkeleton(query.isPlaceholderData);
  const items = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);
  const canManage = query.data?.pages[0]?.canManage ?? false;
  const sync = useWorkspaceMutation({
    mutationFn: postsApi.sync,
    invalidate: ["posts"],
    onSuccess: (r) =>
      showToast(
        r.failed > 0
          ? t("pstSyncedWithFailures", { count: r.synced, failed: r.failed })
          : t("pstSynced", { count: r.synced }),
        { tone: r.failed > 0 ? "warning" : "success" },
      ),
  });

  const renderItem = useCallback(({ item }: { item: SocialPost }) => <PostRow item={item} onOpen={setOpen} />, []);
  const onEnd = useCallback(() => {
    if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
  }, [query]);

  const chips = [
    { key: "all" as Filter, label: t("inbFolderAll") },
    ...POST_AUTOMATIONS.map((m) => ({ key: m as Filter, label: t(AUTOMATION_LABEL[m]) })),
  ];

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-page">
      <View className="mx-auto w-full max-w-[640px] flex-row items-center gap-2 px-5 pt-4 pb-3">
        <Text accessibilityRole="header" className="flex-1 font-sans-bold text-[24px] text-ink">
          {t("tabPosts")}
        </Text>
        {!locked ? (
          <>
            <HeaderButton label={t("pstCommentRules")} onPress={() => setRulesOpen(true)}>
              <MessageSquareText size={18} strokeWidth={1.9} color={colors.text2} />
            </HeaderButton>
            {canManage ? (
              <HeaderButton label={t("pstSync")} busy={sync.isPending} onPress={() => sync.mutate()}>
                <RefreshCw size={18} strokeWidth={1.9} color={colors.text2} />
              </HeaderButton>
            ) : null}
          </>
        ) : null}
      </View>
      <View className="mx-auto w-full max-w-[640px] flex-1 px-5">
        <PlanGate>
          <View className="gap-3 pb-3">
            <SearchField value={searchText} onChange={setSearchText} placeholder={t("pstSearchHint")} />
            <FilterChips chips={chips} value={filter} onChange={setFilter} />
            <TopProgressBar visible={query.isPlaceholderData} />
          </View>
          {query.data && !swapping ? (
            <Animated.FlatList
              data={items}
              keyExtractor={(p) => p.id}
              renderItem={renderItem}
              ItemSeparatorComponent={ListSeparator}
              onEndReached={onEnd}
              onEndReachedThreshold={0.4}
              onScroll={onDockScroll}
              scrollEventThrottle={16}
              keyboardDismissMode="on-drag"
              style={filterDim}
              pointerEvents={query.isPlaceholderData ? "none" : "auto"}
              contentContainerStyle={{ flexGrow: 1, paddingBottom: dockBottomPadding(dockInsets.bottom) }}
              refreshControl={<RefreshControl refreshing={pulling} onRefresh={onRefresh} tintColor={colors.brand} colors={[colors.brand]} />}
              ListEmptyComponent={
                filter !== "all" || search ? (
                  <EmptyState title={t("pstNoMatches")} />
                ) : (
                  <EmptyState
                    title={t("pstEmptyTitle")}
                    body={t("pstEmptyBody")}
                    action={canManage ? <SazButton label={t("pstSync")} loading={sync.isPending} onPress={() => sync.mutate()} /> : undefined}
                  />
                )
              }
              ListFooterComponent={<ListFooter loading={query.isFetchingNextPage} />}
            />
          ) : query.isError ? (
            <ErrorState onRetry={() => void query.refetch()} />
          ) : (
            <SkeletonList rows={6} avatar />
          )}
        </PlanGate>
      </View>
      <PostSheet post={open} canManage={canManage} onClose={() => setOpen(null)} />
      <AccountRulesSheet visible={rulesOpen} onClose={() => setRulesOpen(false)} />
    </SafeAreaView>
  );
}
