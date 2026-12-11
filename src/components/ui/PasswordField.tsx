import { Eye, EyeOff, Lock } from "lucide-react-native";
import { useThemeColors } from "@/features/settings/theme";
import { forwardRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { type TextInputProps } from "react-native";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { LabeledField, type TextInputHandle } from "@/components/ui/LabeledField";

interface PasswordFieldProps extends Omit<TextInputProps, "secureTextEntry"> {
  label: string;
  error?: string;
  trailingLabel?: ReactNode;
  required?: boolean;
}

export const PasswordField = forwardRef<TextInputHandle, PasswordFieldProps>(
  function PasswordField(
    { label, error, trailingLabel, required = true, ...rest },
    ref,
  ) {
    const { t } = useTranslation();
    const colors = useThemeColors();
    const [hidden, setHidden] = useState(true);

    return (
      <LabeledField
        ref={ref}
        label={label}
        required={required}
        error={error}
        trailingLabel={trailingLabel}
        secureTextEntry={hidden}
        autoCapitalize="none"
        autoCorrect={false}
        ltr
        icon={<Lock size={18} strokeWidth={1.75} color={colors.muted} />}
        suffix={
          <AnimatedPressable
            onPress={() => setHidden((prev) => !prev)}
            accessibilityRole="button"
            accessibilityLabel={hidden ? t("showPassword") : t("hidePassword")}
            hitSlop={8}
            className="h-10 w-10 items-center justify-center"
          >
            {hidden ? (
              <Eye size={18} strokeWidth={1.75} color={colors.muted} />
            ) : (
              <EyeOff size={18} strokeWidth={1.75} color={colors.muted} />
            )}
          </AnimatedPressable>
        }
        {...rest}
      />
    );
  },
);
