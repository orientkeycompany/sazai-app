import { Check, Search } from "lucide-react-native";
import { useThemeColors } from "@/features/settings/theme";
import { memo, useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  FlatList,
  Text,
  TextInput,
  View,
} from "react-native";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { AppSheet } from "@/components/ui/AppSheet";
import { rtlInputStyle } from "@/core/ui/rtlScroll";
import { cn } from "@/core/utils/cn";
import { findLanguage } from "@/l10n/languages";

export interface PickerOption<T = string> {
  value: T;
  label: string;
  subtitle?: string;
}

interface OptionPickerModalProps<T = string> {
  visible: boolean;
  title: string;
  options: readonly PickerOption<T>[];
  selectedValue?: T | null;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyText?: string;
  onSelect: (option: PickerOption<T>) => void;
  onClose: () => void;
}

const OptionRow = memo(function OptionRow({
  label,
  subtitle,
  selected,
  onPress,
}: {
  label: string;
  subtitle?: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <AnimatedPressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      className={cn(
        "flex-row items-center justify-between gap-3 rounded-[16px] border px-4 py-3.5",
        selected
          ? "border-brand bg-brand-soft/60"
          : "border-border bg-surface",
      )}
    >
      <View className="flex-1 gap-0.5">
        <Text numberOfLines={1} className="font-sans-semibold text-[15px] text-ink">
          {label}
        </Text>
        {subtitle ? (
          <Text numberOfLines={1} className="font-sans text-[12.5px] text-muted">
            {subtitle}
          </Text>
        ) : null}
      </View>
      <View
        className={cn(
          "h-[22px] w-[22px] items-center justify-center rounded-full border",
          selected ? "border-brand bg-brand" : "border-border bg-surface",
        )}
      >
        {selected ? <Check size={13} strokeWidth={2.8} color="#FFFFFF" /> : null}
      </View>
    </AnimatedPressable>
  );
});

export function OptionPickerModal<T = string>({
  visible,
  title,
  options,
  selectedValue,
  searchable = false,
  searchPlaceholder,
  emptyText,
  onSelect,
  onClose,
}: OptionPickerModalProps<T>) {
  const { t, i18n } = useTranslation();
  const isRtl = findLanguage(i18n.language).rtl;
  const colors = useThemeColors();
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) =>
      `${opt.label} ${opt.subtitle ?? ""}`.toLowerCase().includes(q),
    );
  }, [options, query]);

  const handleClose = useCallback(() => {
    setQuery("");
    onClose();
  }, [onClose]);

  const renderItem = useCallback(
    ({ item }: { item: PickerOption<T> }) => (
      <OptionRow
        label={item.label}
        subtitle={item.subtitle}
        selected={item.value === selectedValue}
        onPress={() => {
          setQuery("");
          onSelect(item);
        }}
      />
    ),
    [onSelect, selectedValue],
  );

  return (
    <AppSheet visible={visible} title={title} size="tall" onClose={handleClose}>
      {searchable ? (
        <View className="px-5 pt-3.5 pb-1">
          <View className="h-11 flex-row items-center gap-2 rounded-field border border-border bg-surface-soft px-3.5">
            <Search size={17} strokeWidth={1.75} color={colors.faint} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={searchPlaceholder ?? t("searchOptionHint")}
              placeholderTextColor={colors.placeholder}
              autoCapitalize="none"
              autoCorrect={false}
              style={rtlInputStyle(isRtl)}
              className="flex-1 font-sans text-[14.5px] text-ink"
            />
          </View>
        </View>
      ) : null}

      <FlatList
        data={filtered}
        keyExtractor={(_, idx) => String(idx)}
        renderItem={renderItem}
        contentContainerClassName="gap-2 px-5 py-3.5 pb-8"
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <Text className="py-10 text-center font-sans text-[14px] text-muted">
            {emptyText ?? t("optionNoMatch")}
          </Text>
        }
      />
    </AppSheet>
  );
}
