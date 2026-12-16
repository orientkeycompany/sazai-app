import { forwardRef, useState, type ComponentRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useThemeColors } from "@/features/settings/theme";
import { Text, TextInput, View, type TextInputProps } from "react-native";

import { rtlInputStyle } from "@/core/ui/rtlScroll";
import { cn } from "@/core/utils/cn";
import { findLanguage } from "@/l10n/languages";

export type TextInputHandle = ComponentRef<typeof TextInput>;

interface LabeledFieldProps extends TextInputProps {
  label: string;
  required?: boolean;
  showRequiredMark?: boolean;
  error?: string;
  icon?: ReactNode;
  suffix?: ReactNode;
  trailingLabel?: ReactNode;
  ltr?: boolean;
}

export const LabeledField = forwardRef<TextInputHandle, LabeledFieldProps>(
  function LabeledField(
    {
      label,
      required = false,
      showRequiredMark = false,
      error,
      icon,
      suffix,
      trailingLabel,
      ltr = false,
      className,
      style,
      onFocus,
      onBlur,
      ...rest
    },
    ref,
  ) {
    const [focused, setFocused] = useState(false);
    const colors = useThemeColors();
    const isRtl = findLanguage(useTranslation().i18n.language).rtl;

    return (
      <View className="w-full gap-1.5">
        <View className="flex-row items-center justify-between gap-2">
          <View className="flex-row items-center gap-1">
            <Text className="font-sans-medium text-[13.5px] text-text2">
              {label}
            </Text>
            {required && showRequiredMark ? (
              <Text className="font-sans-medium text-[13.5px] text-brand">*</Text>
            ) : null}
          </View>
          {trailingLabel}
        </View>

        <View
          className={cn(
            // Multiline grows with its text instead of overflowing a fixed 48px box.
            rest.multiline
              ? "min-h-[104px] flex-row items-start rounded-field border bg-surface px-3.5 py-1.5 gap-2.5"
              : "h-12 flex-row items-center rounded-field border bg-surface px-3.5 gap-2.5",
            error
              ? "border-danger"
              : focused
                ? "border-brand"
                : "border-border",
          )}
        >
          {icon ? <View className="items-center justify-center">{icon}</View> : null}
          <TextInput
            ref={ref}
            placeholderTextColor={colors.placeholder}
            onFocus={(e) => {
              setFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setFocused(false);
              onBlur?.(e);
            }}
            style={[
              rtlInputStyle(isRtl, ltr),
              rest.multiline ? { textAlignVertical: "top", minHeight: 88 } : null,
              style,
            ]}
            className={cn(
              "flex-1 font-sans text-[15px] text-ink py-2",
              className,
            )}
            {...rest}
          />
          {suffix}
        </View>

        {error ? (
          <Text
            accessibilityRole="alert"
            className="font-sans text-[12.5px] leading-snug text-danger"
          >
            {error}
          </Text>
        ) : null}
      </View>
    );
  },
);
