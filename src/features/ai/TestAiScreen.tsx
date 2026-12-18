import { RotateCcw, SendHorizontal, SlidersHorizontal } from "lucide-react-native";
import { memo, useCallback, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from "react-native";

import { PlanGate } from "@/components/app/PlanGate";
import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { AppSheet } from "@/components/ui/AppSheet";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { LabeledField } from "@/components/ui/LabeledField";
import { PickerField } from "@/components/ui/PickerField";
import { SazButton } from "@/components/ui/SazButton";
import { SkeletonBox } from "@/components/ui/Skeleton";
import { metaLine } from "@/core/utils/bidi";
import { rtlFlipStyle, rtlInputStyle } from "@/core/ui/rtlScroll";
import { cn } from "@/core/utils/cn";
import { aiApi, type ChatTurn, type PlaygroundOverrides } from "@/data/api/aiApi";
import { formatApiError } from "@/data/api/httpClient";
import type { PlaygroundRun } from "@/data/models/ai";
import { useWorkspaceMutation, useWorkspaceQuery } from "@/data/query/workspaceQuery";
import { languageOptions, lengthOptions, toneOptions } from "@/features/ai/aiOptions";
import { useThemeColors } from "@/features/settings/theme";
import { usePlanLocked } from "@/features/settings/hooks";
import { EmptyState, ErrorState, SettingsPage, useIsRtl } from "@/features/settings/ui";

interface Bubble extends ChatTurn {
  id: number;
  run?: PlaygroundRun;
}

const BubbleRow = memo(function BubbleRow({ item }: { item: Bubble }) {
  const { t } = useTranslation();
  const mine = item.role === "user";
  const meta = item.run
    ? metaLine([
        item.run.latency ? t("taiLatency", { seconds: (item.run.latency.total_ms / 1000).toFixed(1) }) : null,
        item.run.retrieved_chunks.length ? t("taiSources", { count: item.run.retrieved_chunks.length }) : null,
        item.run.executed_tools.length ? item.run.executed_tools.map((x) => x.name).join(", ") : null,
      ])
    : "";
  return (
    <View className={cn("max-w-[85%] gap-1", mine ? "self-end" : "self-start")}>
      <View className={cn("rounded-[18px] px-3.5 py-2.5", mine ? "bg-brand" : "border border-border bg-surface")}>
        <Text selectable className={cn("font-sans text-[15px] leading-[21px]", mine ? "text-white" : "text-ink")}>
          {item.content}
        </Text>
      </View>
      {meta ? <Text className="px-1 font-sans text-[12px] leading-[18px] text-muted">{meta}</Text> : null}
    </View>
  );
});

function Separator() {
  return <View className="h-2.5" />;
}

function OverridesSheet({
  visible,
  value,
  onChange,
  onClose,
}: {
  visible: boolean;
  value: PlaygroundOverrides;
  onChange: (v: PlaygroundOverrides) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <AppSheet
      padded
      visible={visible}
      title={t("taiOverrides")}
      subtitle={t("taiOverridesSub")}
      onClose={onClose}
      footer={<SazButton variant="ghost" label={t("taiResetOverrides")} onPress={() => onChange({})} />}
    >
      <ScrollView contentContainerClassName="gap-4 pb-4" keyboardShouldPersistTaps="handled">
        <PickerField label={t("aiTone")} value={value.tone ?? null} options={toneOptions(t)} placeholder={t("taiDefault")} onChange={(tone) => onChange({ ...value, tone })} />
        <PickerField
          label={t("aiLength")}
          value={value.length ?? null}
          options={lengthOptions(t)}
          placeholder={t("taiDefault")}
          onChange={(length) => onChange({ ...value, length })}
        />
        <PickerField
          label={t("aiLanguage")}
          value={value.language ?? null}
          options={languageOptions(t)}
          placeholder={t("taiDefault")}
          onChange={(language) => onChange({ ...value, language })}
        />
        <LabeledField
          label={t("taiExtra")}
          value={value.extra_instructions ?? ""}
          onChangeText={(extra_instructions) => onChange({ ...value, extra_instructions })}
          multiline
          maxLength={2000}
          className="min-h-[96px] pt-2"
        />
      </ScrollView>
    </AppSheet>
  );
}

export function TestAiScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const isRtl = useIsRtl();
  const locked = usePlanLocked();
  const info = useWorkspaceQuery(["playground"], aiApi.playground, { enabled: !locked });
  const [messages, setMessages] = useState<Bubble[]>([]);
  const [draft, setDraft] = useState("");
  const [overrides, setOverrides] = useState<PlaygroundOverrides>({});
  const [sheet, setSheet] = useState(false);
  const nextId = useRef(1);
  const list = useRef<FlatList<Bubble>>(null);

  const run = useWorkspaceMutation({
    mutationFn: (v: { message: string; history: ChatTurn[] }) => aiApi.run(v.message, v.history, overrides),
    onSuccess: (result) => setMessages((m) => [...m, { id: nextId.current++, role: "assistant", content: result.reply_text, run: result }]),
    // Shown under the question instead of a toast, so the reason stays visible next to it.
    onError: () => undefined,
  });
  const failed = run.isError && !run.isPending && messages.at(-1)?.role === "user";

  const send = useCallback(
    (text: string) => {
      const message = text.trim();
      if (!message || run.isPending) return;
      const history = messages.map(({ role, content }) => ({ role, content }));
      setMessages((m) => [...m, { id: nextId.current++, role: "user", content: message }]);
      setDraft("");
      run.mutate({ message, history });
    },
    [messages, run],
  );

  const renderItem = useCallback(({ item }: { item: Bubble }) => <BubbleRow item={item} />, []);
  const overridden = Object.values(overrides).some((v) => v !== undefined && v !== "");

  const right = (
    <View className="flex-row gap-2">
      {messages.length ? (
        <AnimatedPressable
          onPress={() => setMessages([])}
          accessibilityRole="button"
          accessibilityLabel={t("taiClear")}
          className="h-10 w-10 items-center justify-center rounded-[12px] border border-border bg-surface"
        >
          <RotateCcw size={17} strokeWidth={1.9} color={colors.text2} />
        </AnimatedPressable>
      ) : null}
      <AnimatedPressable
        onPress={() => setSheet(true)}
        accessibilityRole="button"
        accessibilityLabel={t("taiOverrides")}
        accessibilityState={{ selected: overridden }}
        className={cn("h-10 w-10 items-center justify-center rounded-[12px] border", overridden ? "border-brand bg-brand-soft" : "border-border bg-surface")}
      >
        <SlidersHorizontal size={16} strokeWidth={1.75}color={overridden ? colors.brand : colors.text2} />
      </AnimatedPressable>
    </View>
  );

  const empty = info.data ? (
    <View className="gap-3">
      <EmptyState title={t("taiEmptyTitle")} body={t("taiEmptyBody", { count: info.data.docs_count })} />
      <View className="flex-row flex-wrap justify-center gap-2">
        {info.data.suggested_prompts.map((p) => (
          <AnimatedPressable key={p} onPress={() => send(p)} accessibilityRole="button" className="rounded-full border border-border bg-surface px-3.5 py-2">
            <Text className="font-sans-medium text-[13.5px] text-text2">{p}</Text>
          </AnimatedPressable>
        ))}
      </View>
    </View>
  ) : info.isError ? (
    <ErrorState onRetry={() => void info.refetch()} />
  ) : (
    <View className="gap-3 pt-6">
      <SkeletonBox className="h-12 w-2/3 self-start rounded-[18px]" />
      <SkeletonBox className="h-12 w-1/2 self-end rounded-[18px]" />
    </View>
  );

  return (
    <SettingsPage title={t("navTestAi")} right={right} scroll={false} fallback="/(app)/(tabs)/home">
      <PlanGate>
        <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <FlatList
            ref={list}
            data={messages}
            keyExtractor={(m) => String(m.id)}
            renderItem={renderItem}
            ItemSeparatorComponent={Separator}
            ListEmptyComponent={empty}
            onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
            keyboardDismissMode="interactive"
            contentContainerClassName="pb-4 pt-1"
            ListFooterComponent={
              run.isPending ? (
                <View className="mt-2.5 self-start rounded-[18px] border border-border bg-surface px-3.5 py-2.5">
                  <Text className="font-sans text-[14px] text-muted">{t("taiThinking")}</Text>
                </View>
              ) : failed ? (
                <View accessibilityLiveRegion="polite" className="mt-2.5 max-w-[85%] gap-2 self-start rounded-[18px] border border-danger/20 bg-danger-bg px-3.5 py-2.5">
                  <Text className="font-sans text-[14px] leading-5 text-danger">{formatApiError(run.error, t)}</Text>
                  <AnimatedPressable
                    onPress={() => run.variables && run.mutate(run.variables)}
                    accessibilityRole="button"
                    hitSlop={8}
                    className="self-start"
                  >
                    <Text className="font-sans-semibold text-[13.5px] text-ink">{t("retry")}</Text>
                  </AnimatedPressable>
                </View>
              ) : undefined
            }
          />
          <GlassSurface variant="card" radius={22} className="mb-3 flex-row items-end gap-2 px-3.5 py-1.5">
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder={t("taiPlaceholder")}
              placeholderTextColor={colors.placeholder}
              multiline
              maxLength={4000}
              accessibilityLabel={t("taiPlaceholder")}
              style={rtlInputStyle(isRtl)}
              className="max-h-[120px] flex-1 py-2 font-sans text-[15px] text-ink"
            />
            <AnimatedPressable
              onPress={() => send(draft)}
              disabled={!draft.trim() || run.isPending}
              accessibilityRole="button"
              accessibilityLabel={t("taiSend")}
              className={cn("mb-0.5 h-11 w-11 items-center justify-center rounded-full", draft.trim() && !run.isPending ? "bg-brand" : "bg-field")}
            >
              <View style={rtlFlipStyle(isRtl)}>
                <SendHorizontal size={17} strokeWidth={2} color={draft.trim() && !run.isPending ? "#FFFFFF" : colors.faint} />
              </View>
            </AnimatedPressable>
          </GlassSurface>
        </KeyboardAvoidingView>
      </PlanGate>
      <OverridesSheet visible={sheet} value={overrides} onChange={setOverrides} onClose={() => setSheet(false)} />
    </SettingsPage>
  );
}
