import { Ellipsis } from "lucide-react-native";
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, Text, View, type LayoutChangeEvent } from "react-native";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { OptionPickerModal } from "@/components/ui/OptionPickerModal";
import { splitChips } from "@/core/ui/chipLayout";
import { getHorizontalRtlConfig } from "@/core/ui/rtlScroll";
import { cn } from "@/core/utils/cn";
import { useThemeColors } from "@/features/settings/theme";
import { useIsRtl } from "@/features/settings/ui";

export interface FilterChip<K extends string = string> {
  key: K;
  label: string;
  count?: number;
}

interface FilterChipsProps<K extends string> {
  chips: FilterChip<K>[];
  value: K;
  onChange: (key: K) => void;
  /**
   * Shows at most the first `maxVisible` chips (plus the selected one) and moves the rest behind a
   * "more" button that opens a picker. Fewer are shown when the labels are too wide for the screen
   * (long words in some languages), so no chip is ever cut off.
   */
  maxVisible?: number;
}

const CHIP_SHAPE = "h-9 flex-row items-center gap-2 rounded-full border px-3.5";

function ChipContent({ chip, active }: { chip: FilterChip; active: boolean }) {
  return (
    <>
      <Text
        style={{ textAlignVertical: "center", includeFontPadding: false }}
        className={cn("font-sans-medium text-[13px] leading-5", active ? "text-white" : "text-text2")}
      >
        {chip.label}
      </Text>
      {chip.count != null ? (
        <View className={cn("h-5 min-w-5 items-center justify-center rounded-full px-1.5", active ? "bg-white/20" : "bg-field")}>
          <Text
            style={{ fontVariant: ["tabular-nums"], textAlign: "center", textAlignVertical: "center", includeFontPadding: false }}
            className={cn("font-num-medium text-[12px] leading-5", active ? "text-white" : "text-muted")}
          >
            {chip.count}
          </Text>
        </View>
      ) : null}
    </>
  );
}

function FilterChipsBase<K extends string>({ chips: allChips, value, onChange, maxVisible }: FilterChipsProps<K>) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const [moreOpen, setMoreOpen] = useState(false);
  const [rowWidth, setRowWidth] = useState(0);
  const [widths, setWidths] = useState<Partial<Record<K, number>>>({});
  const measure = useCallback((key: K, width: number) => {
    setWidths((prev) => (Math.abs((prev[key] ?? 0) - width) < 0.5 ? prev : { ...prev, [key]: width }));
  }, []);
  const onRowLayout = useCallback((e: LayoutChangeEvent) => setRowWidth(e.nativeEvent.layout.width), []);
  const canOverflow = Boolean(maxVisible) && allChips.length > 1;
  const { chips, overflow } = useMemo(
    () => splitChips(allChips, value, maxVisible, widths, rowWidth),
    [allChips, maxVisible, rowWidth, value, widths],
  );
  const isRtl = useIsRtl();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const { mirror, scrollDirection, itemDirection } = getHorizontalRtlConfig(isRtl);

  useEffect(() => {
    scrollRef.current?.scrollTo({ x: 0, animated: false });
  }, [isRtl]);

  const moreButton = overflow.length ? (
    <AnimatedPressable
      onPress={() => setMoreOpen(true)}
      accessibilityRole="button"
      accessibilityLabel={t("prdFilters")}
      hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
      className="h-9 w-9 items-center justify-center rounded-full border border-border bg-surface"
    >
      <Ellipsis size={16} strokeWidth={1.75} color={colors.text2} />
    </AnimatedPressable>
  ) : null;

  return (
    <>
    {/* Bleeds past the 20px page padding so chips scroll to the screen edge instead of being cut. The "more"
        button sits outside the scrolling row, so a long label in any language can never push it off screen. */}
    <View onLayout={canOverflow ? onRowLayout : undefined} style={{ flexDirection: "row", alignItems: "center", marginHorizontal: -20 }}>
    {canOverflow ? (
      // Invisible copy of every chip, only to learn their widths in the current language and font.
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ position: "absolute", top: 0, start: 0, opacity: 0, flexDirection: "row" }}
      >
        {allChips.map((chip) => (
          <View key={chip.key} onLayout={(e) => measure(chip.key, e.nativeEvent.layout.width)} className={cn(CHIP_SHAPE, "border-border")}>
            <ChipContent chip={chip} active={false} />
          </View>
        ))}
      </View>
    ) : null}
    <ScrollView
      ref={scrollRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      // ScrollView flexes by default: chips stretch tall in a column, collapse in a row.
      style={[
        { flexGrow: 1, flexShrink: 1 },
        mirror ? { direction: scrollDirection, transform: [{ scaleX: -1 }] } : { direction: scrollDirection },
      ]}
      contentContainerStyle={{ direction: scrollDirection }}
      contentContainerClassName={cn("items-center gap-2 py-1", moreButton ? "ps-5 pe-2" : "px-5")}
      keyboardShouldPersistTaps="handled"
    >
      {chips.map((chip) => {
        const active = chip.key === value;
        return (
          <View
            key={chip.key}
            style={mirror ? { transform: [{ scaleX: -1 }], direction: itemDirection } : { direction: itemDirection }}
          >
            <AnimatedPressable
              onPress={() => onChange(chip.key)}
              accessibilityRole="tab"
              hitSlop={{ top: 4, bottom: 4 }}
              accessibilityState={{ selected: active }}
              accessibilityLabel={chip.count != null ? `${chip.label}, ${chip.count}` : chip.label}
              className={cn(CHIP_SHAPE, active ? "border-brand bg-brand" : "border-border bg-surface")}
            >
              <ChipContent chip={chip} active={active} />
            </AnimatedPressable>
          </View>
        );
      })}
    </ScrollView>
    {moreButton ? <View style={{ marginEnd: 20 }}>{moreButton}</View> : null}
    </View>
    {overflow.length ? (
      <OptionPickerModal
        visible={moreOpen}
        title={t("prdFilters")}
        options={overflow.map((c) => ({ value: c.key, label: c.label, subtitle: c.count != null ? String(c.count) : undefined }))}
        selectedValue={value}
        onSelect={(option) => {
          setMoreOpen(false);
          onChange(option.value);
        }}
        onClose={() => setMoreOpen(false)}
      />
    ) : null}
    </>
  );
}

/** Horizontal single-select chip row (status tabs, categories). */
export const FilterChips = memo(FilterChipsBase) as typeof FilterChipsBase;
