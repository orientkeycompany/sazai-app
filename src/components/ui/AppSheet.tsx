import { X } from "lucide-react-native";
import { cn } from "@/core/utils/cn";
import { useThemeColors } from "@/features/settings/theme";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { findLanguage } from "@/l10n/languages";

interface AppSheetProps {
  visible: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  size?: "compact" | "tall";
  footer?: ReactNode;
  children: ReactNode;
  /** Adds horizontal padding around the body. */
  padded?: boolean;
}

export function AppSheet({
  visible,
  title,
  subtitle,
  onClose,
  size = "tall",
  footer,
  children,
  padded = false,
}: AppSheetProps) {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const isRtl = findLanguage(i18n.language).rtl;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{
          flex: 1,
          justifyContent: "flex-end",
          direction: isRtl ? "rtl" : "ltr",
        }}
      >
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t("close")}
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: "rgba(15, 12, 28, 0.42)" },
          ]}
        />

        <View
          style={{
            width: "100%",
            maxWidth: 560,
            alignSelf: "center",
            backgroundColor: colors.surface,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            maxHeight: size === "compact" ? "68%" : "86%",
            height: size === "tall" ? "84%" : undefined,
            shadowColor: "#141026",
            shadowOpacity: 0.16,
            shadowRadius: 24,
            shadowOffset: { width: 0, height: -6 },
            elevation: 16,
            overflow: "hidden",
          }}
        >
          <View className="items-center pt-2.5 pb-1">
            <View className="h-1 w-10 rounded-full bg-border" />
          </View>

          <View className="flex-row items-center justify-between gap-3 border-b border-divider px-5 py-3">
            <View className="flex-1 gap-0.5">
              <Text
                accessibilityRole="header"
                numberOfLines={1}
                className="font-sans-semibold text-[17px] text-ink"
              >
                {title}
              </Text>
              {subtitle ? (
                <Text
                  numberOfLines={1}
                  className="font-sans text-[12.5px] text-muted"
                >
                  {subtitle}
                </Text>
              ) : null}
            </View>

            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={t("close")}
              hitSlop={8}
              className="h-9 w-9 items-center justify-center rounded-full border border-border bg-surface-soft"
              style={({ pressed }) => [pressed ? { opacity: 0.75 } : undefined]}
            >
              <X size={18} strokeWidth={1.85} color={colors.text2} />
            </Pressable>
          </View>

          <View className={cn(size === "tall" ? "flex-1" : "flex-shrink", padded && "px-5 pt-3.5")}>
            {children}
          </View>

          {footer ? (
            <View
              style={{ paddingBottom: Math.max(insets.bottom, 16) }}
              className="border-t border-divider bg-page px-5 pt-3.5"
            >
              {footer}
            </View>
          ) : (
            <View style={{ height: Math.max(insets.bottom, 12) }} />
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
