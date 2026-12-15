import { memo } from "react";
import { ScrollView, Text, View } from "react-native";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { cn } from "@/core/utils/cn";

export interface FilterChip<K extends string = string> {
  key: K;
  label: string;
  count?: number;
}

interface FilterChipsProps<K extends string> {
  chips: FilterChip<K>[];
  value: K;
  onChange: (key: K) => void;
}

function FilterChipsBase<K extends string>({ chips, value, onChange }: FilterChipsProps<K>) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      // ScrollView flexes by default: chips stretch tall in a column, collapse in a row.
      // Bleeds past the 20px page padding so chips scroll to the screen edge instead of being cut.
      style={{ flexGrow: 0, flexShrink: 0, marginHorizontal: -20 }}
      contentContainerClassName="items-center gap-2 px-5 py-1"
      keyboardShouldPersistTaps="handled"
    >
      {chips.map((chip) => {
        const active = chip.key === value;
        return (
          <AnimatedPressable
            key={chip.key}
            onPress={() => onChange(chip.key)}
            accessibilityRole="tab"
            hitSlop={{ top: 4, bottom: 4 }}
            accessibilityState={{ selected: active }}
            accessibilityLabel={chip.count != null ? `${chip.label}, ${chip.count}` : chip.label}
            className={cn(
              "h-9 flex-row items-center gap-2 rounded-full border px-3.5",
              active ? "border-brand bg-brand" : "border-border bg-surface",
            )}
          >
            <Text
              style={{ textAlignVertical: "center", includeFontPadding: false }}
              className={cn("font-sans-medium text-[13px] leading-5", active ? "text-white" : "text-text2")}
            >
              {chip.label}
            </Text>
            {chip.count != null ? (
              <View
                className={cn("h-5 min-w-5 items-center justify-center rounded-full px-1.5", active ? "bg-white/20" : "bg-field")}
              >
                <Text
                  style={{ fontVariant: ["tabular-nums"], textAlign: "center", textAlignVertical: "center", includeFontPadding: false }}
                  className={cn("font-num-medium text-[12px] leading-5", active ? "text-white" : "text-muted")}
                >
                  {chip.count}
                </Text>
              </View>
            ) : null}
          </AnimatedPressable>
        );
      })}
    </ScrollView>
  );
}

/** Horizontal single-select chip row (status tabs, categories). */
export const FilterChips = memo(FilterChipsBase) as typeof FilterChipsBase;
