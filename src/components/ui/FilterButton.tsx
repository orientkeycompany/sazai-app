import { SlidersHorizontal } from "lucide-react-native";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { cn } from "@/core/utils/cn";
import { useThemeColors } from "@/features/settings/theme";

interface FilterButtonProps {
  onPress: () => void;
  label: string;
  active?: boolean;
}

/** Square icon button that opens a filter sheet; matches the 44px search field height. */
export function FilterButton({ onPress, label, active }: FilterButtonProps) {
  const colors = useThemeColors();
  return (
    <AnimatedPressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!active }}
      className={cn(
        "h-11 w-11 items-center justify-center rounded-full border",
        active ? "border-brand bg-brand-soft" : "border-border bg-surface",
      )}
    >
      <SlidersHorizontal size={16} strokeWidth={1.75} color={active ? colors.brand : colors.text2} />
    </AnimatedPressable>
  );
}
