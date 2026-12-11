import { ChevronDown } from "lucide-react-native";
import { useThemeColors } from "@/features/settings/theme";
import { memo, useState } from "react";
import { Text, View } from "react-native";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import {
  OptionPickerModal,
  type PickerOption,
} from "@/components/ui/OptionPickerModal";
import { cn } from "@/core/utils/cn";

interface PickerFieldProps<T extends string | number> {
  label: string;
  value: T | null;
  options: readonly PickerOption<T>[];
  onChange: (value: T) => void;
  placeholder?: string;
  searchable?: boolean;
  required?: boolean;
  error?: string;
  disabled?: boolean;
}

/** Field that shows the current choice and opens an option sheet. */
function PickerFieldBase<T extends string | number>({
  label,
  value,
  options,
  onChange,
  placeholder,
  searchable = false,
  required = false,
  error,
  disabled = false,
}: PickerFieldProps<T>) {
  const colors = useThemeColors();
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value)?.label ?? "";

  return (
    <View className="gap-1.5">
      <Text className="font-sans-medium text-[13.5px] text-text2">
        {label}
        {required ? <Text className="text-brand"> *</Text> : null}
      </Text>
      <AnimatedPressable
        onPress={disabled ? undefined : () => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={label}
        className={cn(
          "h-12 flex-row items-center gap-2.5 rounded-field border bg-surface px-3.5",
          error ? "border-danger" : "border-border",
          disabled && "opacity-50",
        )}
      >
        <Text
          numberOfLines={1}
          className={cn(
            "flex-1 font-sans text-[15px]",
            current ? "text-ink" : "text-placeholder",
          )}
        >
          {current || placeholder || ""}
        </Text>
        <ChevronDown size={16} strokeWidth={1.85} color={colors.faint} />
      </AnimatedPressable>
      {error ? (
        <Text accessibilityRole="alert" className="font-sans text-[12.5px] text-danger">
          {error}
        </Text>
      ) : null}
      <OptionPickerModal<T>
        visible={open}
        title={label}
        options={options}
        selectedValue={value}
        searchable={searchable}
        onSelect={(option) => {
          onChange(option.value);
          setOpen(false);
        }}
        onClose={() => setOpen(false)}
      />
    </View>
  );
}

export const PickerField = memo(PickerFieldBase) as typeof PickerFieldBase;
