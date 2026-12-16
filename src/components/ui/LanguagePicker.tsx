import { useQueryClient } from "@tanstack/react-query";
import { Check, ChevronDown, Globe, Search, X } from "lucide-react-native";
import { useIsRtl } from "@/features/settings/ui";
import { useThemeColors } from "@/features/settings/theme";
import { memo, useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, Text, TextInput, View } from "react-native";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { StaggeredItem } from "@/components/ui/StaggeredItem";
import { AppSheet } from "@/components/ui/AppSheet";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { rtlInputStyle } from "@/core/ui/rtlScroll";
import { cn } from "@/core/utils/cn";
import { settingsApi } from "@/data/api/settingsApi";
import { setAppLocale } from "@/l10n/i18n";
import {
  APP_LANGUAGES,
  findLanguage,
  type AppLanguage,
} from "@/l10n/languages";
import { useSessionStore } from "@/state/sessionStore";

interface LanguageTileProps {
  item: AppLanguage;
  selected: boolean;
  onSelect: (code: string) => void;
}

const LanguageTile = memo(function LanguageTile({
  item,
  selected,
  onSelect,
}: LanguageTileProps) {
  const appRtl = useIsRtl();
  const align = { textAlign: appRtl ? "right" : "left" } as const;
  return (
    <AnimatedPressable
      onPress={() => onSelect(item.code)}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${item.native}, ${item.english}`}
      className={cn(
        "flex-row items-center gap-3 rounded-card border px-3.5 py-3",
        selected ? "border-brand bg-brand-soft/60" : "border-border bg-surface",
      )}
    >
      <View
        className={cn(
          "h-10 w-10 items-center justify-center rounded-xl",
          selected ? "bg-brand" : "bg-field",
        )}
      >
        <Text
          className={cn(
            "font-num-bold text-[12px]",
            selected ? "text-white" : "text-text2",
          )}
        >
          {item.code.toUpperCase()}
        </Text>
      </View>

      <View className="flex-1 gap-0.5">
        <Text
          numberOfLines={1}
          style={{ writingDirection: item.rtl ? "rtl" : "ltr", ...align }}
          className="font-sans-semibold text-[15px] text-ink"
        >
          {item.native}
        </Text>
        {item.code !== "en" ? (
          <Text
            numberOfLines={1}
            style={{ writingDirection: "ltr", ...align }}
            className="font-num text-[12px] text-muted"
          >
            {item.english}
          </Text>
        ) : null}
        <Text
          numberOfLines={1}
          style={{ writingDirection: item.rtl ? "rtl" : "ltr", ...align }}
          className="mt-0.5 font-sans text-[12.5px] text-muted"
        >
          {item.sample}
        </Text>
      </View>

      <View
        className={cn(
          "h-[22px] w-[22px] items-center justify-center rounded-full border",
          selected ? "border-brand bg-brand" : "border-border bg-surface",
        )}
      >
        {selected ? (
          <Check size={13} strokeWidth={2.8} color="#FFFFFF" />
        ) : null}
      </View>
    </AnimatedPressable>
  );
});

/** `compact` is a round icon-only trigger for the home header (white on the brand gradient). */
export const LanguageButton = memo(function LanguageButton({ compact = false }: { compact?: boolean }) {
  const colors = useThemeColors();
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const current = findLanguage(i18n.language);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return APP_LANGUAGES;
    return APP_LANGUAGES.filter((lang) =>
      `${lang.code} ${lang.native} ${lang.english}`.toLowerCase().includes(q),
    );
  }, [query]);

  const handleSelect = useCallback(
    async (code: string) => {
      await setAppLocale(code);
      setOpen(false);
      setQuery("");
      void queryClient.invalidateQueries();
      if (useSessionStore.getState().status === "authenticated") {
        void settingsApi
          .updateLanguage(findLanguage(code).acceptLanguage)
          .then((next) => useSessionStore.getState().setAuthenticated(next))
          .catch(() => undefined);
      }
    },
    [queryClient],
  );

  const renderItem = useCallback(
    ({ item, index }: { item: AppLanguage; index: number }) => (
      <StaggeredItem index={index}>
        <LanguageTile
          item={item}
          selected={item.code === current.code}
          onSelect={handleSelect}
        />
      </StaggeredItem>
    ),
    [current.code, handleSelect],
  );

  return (
    <>
      {compact ? (
        <AnimatedPressable
          onPress={() => setOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={`${t("chooseLanguage")}, ${current.native}`}
          className="h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-white/15"
        >
          <Globe size={18} strokeWidth={1.85} color="#FFFFFF" />
        </AnimatedPressable>
      ) : (
        <GlassSurface variant="pill" interactive>
          <AnimatedPressable
            onPress={() => setOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={`${t("chooseLanguage")}, ${current.native}`}
            hitSlop={6}
            className="h-10 max-w-[175px] flex-row items-center gap-1.5 px-3"
          >
            <Globe size={16} strokeWidth={1.85} color={colors.brand} />
            <Text
              numberOfLines={1}
              className="flex-shrink font-sans-semibold text-[13px] text-ink"
            >
              {current.native}
            </Text>
            <ChevronDown size={14} strokeWidth={2} color={colors.muted} />
          </AnimatedPressable>
        </GlassSurface>
      )}

      <AppSheet
        visible={open}
        title={t("chooseLanguage")}
        subtitle={t("chooseLanguageSub")}
        size="tall"
        onClose={() => setOpen(false)}
      >
        <View className="px-5 pt-3.5 pb-2.5">
          <View className="h-11 flex-row items-center gap-2.5 rounded-field border border-border bg-surface-soft px-3.5">
            <Search size={17} strokeWidth={1.75} color={colors.muted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={t("searchLanguageHint")}
              placeholderTextColor={colors.placeholder}
              autoCapitalize="none"
              autoCorrect={false}
              style={rtlInputStyle(current.rtl)}
              className="flex-1 font-sans text-[14.5px] text-ink"
            />
            {query.length > 0 ? (
              <AnimatedPressable
                onPress={() => setQuery("")}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={t("close")}
              >
                <X size={16} strokeWidth={1.75} color={colors.muted} />
              </AnimatedPressable>
            ) : null}
          </View>
        </View>

        {filtered.length === 0 ? (
          <View className="flex-1 items-center justify-center gap-2 px-6">
            <Globe size={28} strokeWidth={1.5} color={colors.faint} />
            <Text className="font-sans text-[14px] text-muted">
              {t("languageNoMatch")}
            </Text>
          </View>
        ) : (
          <FlatList
            data={filtered}
            keyExtractor={(item) => item.code}
            renderItem={renderItem}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            contentContainerClassName="gap-2 px-5 pt-1 pb-8"
          />
        )}
      </AppSheet>
    </>
  );
});
