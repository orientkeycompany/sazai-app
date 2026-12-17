import { router, useCanGoBack } from "expo-router";
import { useThemeColors } from "@/features/settings/theme";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Lock,
  Mail,
  Plus,
  Shield,
  User,
} from "lucide-react-native";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { LanguageButton } from "@/components/ui/LanguagePicker";
import { BRAND_ICON } from "@/core/assets/brand";
import { cn } from "@/core/utils/cn";
import { findLanguage } from "@/l10n/languages";

export type AuthHeroIcon =
  | "brand"
  | "register"
  | "mail"
  | "shield"
  | "lock"
  | "workspace";

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  heroIcon: AuthHeroIcon;
  children: ReactNode;
  primaryAction?: ReactNode;
  socialSection?: ReactNode;
  footer?: ReactNode;
  step?: number;
  totalSteps?: number;
  onBack?: () => void;
  showBack?: boolean;
  headerTitle?: string;
}

function HeroMedallion({ icon }: { icon: AuthHeroIcon }) {
  const colors = useThemeColors();
  return (
    <View className="mb-4 items-center">
      <View className="relative h-24 w-24 items-center justify-center rounded-full bg-brand-soft">
        {icon === "brand" ? (
          <Image
            source={BRAND_ICON}
            fadeDuration={0}
            style={{ width: 60, height: 60, borderRadius: 16 }}
            resizeMode="cover"
            accessibilityIgnoresInvertColors
          />
        ) : icon === "register" ? (
          <User size={38} strokeWidth={1.75} color={colors.brand} />
        ) : icon === "mail" ? (
          <Mail size={38} strokeWidth={1.75} color={colors.brand} />
        ) : icon === "shield" ? (
          <Shield size={38} strokeWidth={1.75} color={colors.brand} />
        ) : icon === "lock" ? (
          <Lock size={38} strokeWidth={1.75} color={colors.brand} />
        ) : (
          <Building2 size={38} strokeWidth={1.75} color={colors.brand} />
        )}

        {icon === "register" ? (
          <View className="absolute end-0.5 top-0.5 h-[26px] w-[26px] items-center justify-center rounded-full border-2 border-white bg-brand">
            <Plus size={14} strokeWidth={2.5} color="#FFFFFF" />
          </View>
        ) : null}
      </View>
    </View>
  );
}

export function AuthLayout({
  title,
  subtitle,
  heroIcon,
  children,
  primaryAction,
  socialSection,
  footer,
  step,
  totalSteps = 3,
  onBack,
  showBack = true,
  headerTitle,
}: AuthLayoutProps) {
  const colors = useThemeColors();
  const { t, i18n } = useTranslation();
  const isRtl = findLanguage(i18n.language).rtl;
  const routerCanGoBack = useCanGoBack();
  const canGoBack = showBack && (onBack !== undefined || routerCanGoBack);

  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    if (router.canGoBack()) {
      router.back();
    }
  };

  return (
    <SafeAreaView className="relative flex-1 overflow-hidden bg-page">
      {/* Subtle ambient background shapes */}
      <View
        pointerEvents="none"
        className="absolute -end-24 -top-24 h-64 w-64 rounded-full bg-brand-soft/70"
      />
      <View
        pointerEvents="none"
        className="absolute -start-20 top-12 h-44 w-44 rounded-full bg-brand-soft/80"
      />

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View className="mx-auto w-full max-w-[480px] flex-1">
          <View className="min-h-[52px] flex-row items-center justify-between gap-2.5 px-5 pt-1.5">
            <View className="flex-1 flex-row items-center gap-2.5">
              {canGoBack ? (
                <GlassSurface variant="card" radius={20}>
                  <AnimatedPressable
                    onPress={handleBack}
                    accessibilityRole="button"
                    accessibilityLabel={t("back")}
                    hitSlop={8}
                    className="h-10 w-10 items-center justify-center"
                  >
                    {isRtl ? (
                      <ArrowRight size={18} strokeWidth={1.75} color={colors.ink} />
                    ) : (
                      <ArrowLeft size={18} strokeWidth={1.75} color={colors.ink} />
                    )}
                  </AnimatedPressable>
                </GlassSurface>
              ) : null}

              {headerTitle && headerTitle !== title ? (
                <Text

                  className="flex-1 font-sans-semibold text-[15px] text-text2"
                >
                  {headerTitle}
                </Text>
              ) : null}
            </View>

            <LanguageButton />
          </View>

          <ScrollView
            className="flex-1"
            contentContainerClassName="grow justify-between px-6 pt-2 pb-5"
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          >
            <View>
              {step !== undefined ? (
                <View className="mb-5 flex-row items-center gap-3">
                  <View className="flex-1 flex-row gap-1.5">
                    {Array.from({ length: totalSteps }).map((_, idx) => (
                      <View
                        key={idx}
                        className={cn(
                          "h-1 flex-1 rounded-full",
                          idx + 1 <= step ? "bg-brand" : "bg-divider",
                        )}
                      />
                    ))}
                  </View>
                  <Text
                    style={{ fontVariant: ["tabular-nums"] }}
                    className="font-num-semibold text-[12.5px] text-muted"
                  >
                    {step} / {totalSteps}
                  </Text>
                </View>
              ) : null}

              <HeroMedallion icon={heroIcon} />

              <Text
                accessibilityRole="header"
                className="text-center font-sans-bold text-[24px] leading-[30px] text-ink"
              >
                {title}
              </Text>

              <Text className="mx-auto mt-1.5 mb-7 max-w-[300px] text-center font-sans text-[14px] leading-5 text-muted">
                {subtitle}
              </Text>

              <GlassSurface variant="card" className="p-5">
                <View className="gap-3.5">{children}</View>

                {primaryAction ? <View className="mt-5">{primaryAction}</View> : null}
              </GlassSurface>
              {socialSection ? <View className="mt-4">{socialSection}</View> : null}
            </View>

            {footer ? <View className="pt-6 gap-2">{footer}</View> : null}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
