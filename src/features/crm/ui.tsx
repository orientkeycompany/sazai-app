import { Search, X } from "lucide-react-native";
import { memo, useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Text, TextInput, View } from "react-native";

import { RollingNumber } from "@/components/ui/RollingNumber";
import { formatNumber, formatPercent } from "@/core/utils/money";
import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { ListFooterSkeleton, SkeletonBox } from "@/components/ui/Skeleton";
import { rtlInputStyle } from "@/core/ui/rtlScroll";
import { useThemeColors } from "@/features/settings/theme";
import { useIsRtl } from "@/features/settings/ui";

/** Value that settles `ms` after the last change (search boxes). */
export function useDebounced(value: string, ms = 400): string {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value.trim()), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

export const SearchField = memo(function SearchField({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const isRtl = useIsRtl();
  return (
    <GlassSurface variant="card" radius={22} className="h-11 flex-row items-center gap-2 px-3.5">
      <Search size={17} strokeWidth={1.9} color={colors.faint} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.placeholder}
        returnKeyType="search"
        autoCorrect={false}
        accessibilityLabel={placeholder}
        style={rtlInputStyle(isRtl)}
        className="flex-1 font-sans text-[15px] text-ink"
      />
      {value ? (
        <AnimatedPressable onPress={() => onChange("")} accessibilityRole="button" accessibilityLabel={t("inbClearSearch")} hitSlop={8}>
          <X size={16} strokeWidth={2} color={colors.faint} />
        </AnimatedPressable>
      ) : null}
    </GlassSurface>
  );
});

export interface StatCell {
  label: string;
  value: string | number;
  /** Number cells count up and format with Latin digits; "percent" appends %. */
  unit?: "percent";
}

/** Row of small stat cards; skeletons until `cells` exist. Numeric values count to their figure. */
export const StatRow = memo(function StatRow({ cells }: { cells: StatCell[] | null }) {
  const { i18n } = useTranslation();
  if (!cells) {
    return (
      <View className="flex-row gap-2">
        {[0, 1, 2].map((i) => (
          <SkeletonBox key={i} className="h-[62px] flex-1 rounded-card" />
        ))}
      </View>
    );
  }
  return (
    <View className="flex-row gap-2">
      {cells.map((cell) => (
        <GlassSurface key={cell.label} variant="card" className="flex-1 gap-0.5 px-3 py-2.5">
          {typeof cell.value === "number" ? (
            <RollingNumber
              value={cell.value}
              format={(n) => (cell.unit === "percent" ? formatPercent(n, i18n.language) : formatNumber(n, i18n.language))}
              minimumFontScale={0.7}
              style={{ fontVariant: ["tabular-nums"] }}
              className="font-num-semibold text-[17px] text-ink"
            />
          ) : (
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontVariant: ["tabular-nums"] }} className="font-num-semibold text-[17px] text-ink">
              {cell.value}
            </Text>
          )}
          <Text className="font-sans text-[12px] leading-[16px] text-muted">
            {cell.label}
          </Text>
        </GlassSurface>
      ))}
    </View>
  );
});

export function ListSeparator() {
  return <View className="h-2.5" />;
}

export function ListFooter({ loading }: { loading: boolean }) {
  return loading ? <ListFooterSkeleton /> : null;
}

/** Square icon button used in page headers (sync, add, filters). */
export function HeaderButton({
  label,
  onPress,
  primary = false,
  busy = false,
  children,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  busy?: boolean;
  children: ReactNode;
}) {
  const colors = useThemeColors();
  return (
    <AnimatedPressable
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy }}
      className={
        primary
          ? "h-10 w-10 items-center justify-center rounded-[12px] bg-brand"
          : "h-10 w-10 items-center justify-center rounded-[12px] border border-border bg-surface"
      }
    >
      {busy ? <ActivityIndicator color={primary ? "#FFFFFF" : colors.brand} /> : children}
    </AnimatedPressable>
  );
}

/** Case-insensitive match of a search term against any of the given texts. */
export function matchesSearch(term: string, ...texts: (string | null | undefined)[]): boolean {
  const q = term.trim().toLocaleLowerCase();
  return !q || texts.some((s) => s?.toLocaleLowerCase().includes(q));
}
