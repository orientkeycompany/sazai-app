import * as Haptics from "expo-haptics";
import { useThemeColors } from "@/features/settings/theme";
import type { ReactNode } from "react";
import { ActivityIndicator, Platform, Text, View } from "react-native";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { cn } from "@/core/utils/cn";

export type ButtonVariant = "primary" | "outline" | "ghost";

interface SazButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
  className?: string;
  compact?: boolean;
  pill?: boolean;
}

export function SazButton({
  label,
  onPress,
  variant = "primary",
  loading = false,
  disabled = false,
  icon,
  className,
  compact = false,
  pill = false,
}: SazButtonProps) {
  const colors = useThemeColors();
  const isDisabled = disabled || loading;

  const handlePress = () => {
    if (isDisabled) return;
    if (Platform.OS !== "web") {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    onPress();
  };

  return (
    <AnimatedPressable
      onPress={handlePress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      className={cn(
        "flex-row items-center justify-center px-4",
        pill ? "h-[50px] rounded-full" : "rounded-button",
        !pill && (compact ? "h-[42px]" : "h-12"),
        variant === "primary" && "bg-brand",
        variant === "outline" && "border border-border bg-surface",
        variant === "ghost" && "bg-transparent",
        isDisabled && !loading && "opacity-50",
        className,
      )}
    >
      <View className="flex-row items-center justify-center gap-2">
        {loading ? (
          <ActivityIndicator
            size="small"
            color={variant === "primary" ? "#FFFFFF" : colors.brand}
          />
        ) : null}
        <Text
          numberOfLines={1}
          className={cn(
            "font-sans-semibold text-[15px]",
            variant === "primary" && "text-white",
            variant === "outline" && "text-ink",
            variant === "ghost" && "text-brand-dark",
            loading && "opacity-90",
          )}
        >
          {label}
        </Text>
        {!loading ? icon : null}
      </View>
    </AnimatedPressable>
  );
}
