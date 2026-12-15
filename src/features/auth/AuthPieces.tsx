import { useQuery } from "@tanstack/react-query";
import { Mail } from "lucide-react-native";
import { useThemeColors } from "@/features/settings/theme";
import { memo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { LegalModal } from "@/components/ui/LegalModal";
import { cn } from "@/core/utils/cn";
import { settingsApi } from "@/data/api/settingsApi";

interface AuthTextLinkProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  compact?: boolean;
  className?: string;
}

export const AuthTextLink = memo(function AuthTextLink({
  label,
  onPress,
  disabled = false,
  compact = false,
  className,
}: AuthTextLinkProps) {
  return (
    <AnimatedPressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={10}
      className={cn(
        "justify-center",
        compact ? "min-h-0 py-0.5" : "min-h-11 px-1",
        className,
      )}
    >
      <Text
        className={cn(
          "font-sans-semibold text-brand-dark",
          compact ? "text-[13px]" : "text-[14px]",
          disabled && "opacity-45",
        )}
      >
        {label}
      </Text>
    </AnimatedPressable>
  );
});

interface SwitchAuthLinkProps {
  prompt: string;
  action: string;
  onPress: () => void;
}

export const SwitchAuthLink = memo(function SwitchAuthLink({
  prompt,
  action,
  onPress,
}: SwitchAuthLinkProps) {
  return (
    <View className="mt-1.5 flex-row flex-wrap items-center justify-center gap-1">
      <Text className="font-sans text-[14px] text-muted">{prompt}</Text>
      <AuthTextLink label={action} onPress={onPress} />
    </View>
  );
});

interface AuthEmailCardProps {
  email: string;
}

export const AuthEmailCard = memo(function AuthEmailCard({
  email,
}: AuthEmailCardProps) {
  const colors = useThemeColors();
  return (
    <View className="flex-row items-center gap-2.5 rounded-field border border-border bg-surface px-3.5 py-3">
      <Mail size={18} strokeWidth={1.75} color={colors.brand} />
      <Text
        numberOfLines={1}
        ellipsizeMode="middle"
        style={{ writingDirection: "ltr" }}
        className="flex-1 font-sans-medium text-[14.5px] text-ink"
      >
        {email}
      </Text>
    </View>
  );
});

interface TermsNoteProps {
  template: string;
}

export const TermsNote = memo(function TermsNote({ template }: TermsNoteProps) {
  const { t, i18n } = useTranslation();
  const [modalDoc, setModalDoc] = useState<"terms" | "privacy" | null>(null);
  // Server text when reachable; the bundled copy covers offline and first paint.
  const legal = useQuery({
    queryKey: ["legal", modalDoc, i18n.language],
    queryFn: () => settingsApi.legal(modalDoc ?? "terms"),
    enabled: modalDoc !== null,
    staleTime: 600_000,
    retry: false,
  });

  const parts = template.split(/(\[terms\]|\[privacy\])/g);

  return (
    <>
      <Text className="mt-2.5 text-center font-sans text-[12.5px] leading-[18px] text-muted">
        {parts.map((part, index) => {
          if (part === "[terms]") {
            return (
              <Text
                key={index}
                onPress={() => setModalDoc("terms")}
                className="font-sans-semibold text-brand-dark underline"
              >
                {t("legalTermsTitle").replace(/ /g, "\u00A0")}
              </Text>
            );
          }
          if (part === "[privacy]") {
            return (
              <Text
                key={index}
                onPress={() => setModalDoc("privacy")}
                className="font-sans-semibold text-brand-dark underline"
              >
                {t("legalPrivacyTitle").replace(/ /g, "\u00A0")}
              </Text>
            );
          }
          return <Text key={index}>{part}</Text>;
        })}
      </Text>

      <LegalModal
        visible={modalDoc !== null}
        title={
          modalDoc === "terms" ? t("legalTermsTitle") : t("legalPrivacyTitle")
        }
        body={
          legal.data ?? (modalDoc === "terms" ? t("legalTermsBody") : t("legalPrivacyBody"))
        }
        closeLabel={t("close")}
        onClose={() => setModalDoc(null)}
      />
    </>
  );
});
