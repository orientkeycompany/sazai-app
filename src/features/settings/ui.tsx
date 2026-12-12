import { router, type Href } from "expo-router";
import { useThemeColors } from "@/features/settings/theme";
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight } from "lucide-react-native";
import { memo, useCallback, useEffect, useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, Switch, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import type { UseQueryResult } from "@tanstack/react-query";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { AppSheet } from "@/components/ui/AppSheet";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { SazButton } from "@/components/ui/SazButton";
import { confirmNative } from "@/core/ui/confirm";
import { cn } from "@/core/utils/cn";
import { findLanguage } from "@/l10n/languages";

export const ICON = { size: 20, strokeWidth: 1.75 } as const;

/** True when the active language is written right to left. */
export function useIsRtl(): boolean {
  const colors = useThemeColors();
  const { i18n } = useTranslation();
  return findLanguage(i18n.language).rtl;
}

/** Forward chevron that points to the reading-direction end. */
export function DirChevron({ size = 18, color }: { size?: number; color?: string }) {
  const colors = useThemeColors();
  const Icon = useIsRtl() ? ChevronLeft : ChevronRight;
  return <Icon size={size} strokeWidth={1.75} color={color ?? colors.faint} />;
}

export function goBackToSettings(fallback: Href = "/(app)/(tabs)/settings"): void {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}

interface SettingsPageProps {
  title: string;
  children: ReactNode;
  right?: ReactNode;
  footer?: ReactNode;
  /** `false` lets the child own scrolling (FlatList). */
  scroll?: boolean;
  /** Where back goes when there is no history (deep links). */
  fallback?: Href;
}

export function SettingsPage({
  title,
  children,
  right,
  footer,
  scroll = true,
  fallback,
}: SettingsPageProps) {
  const { t, i18n } = useTranslation();
  const colors = useThemeColors();
  const isRtl = findLanguage(i18n.language).rtl;
  const insets = useSafeAreaInsets();
  const Arrow = isRtl ? ArrowRight : ArrowLeft;

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-page">
      <View className="mx-auto w-full max-w-[640px] flex-row items-center gap-3 px-5 pt-2 pb-3">
        <GlassSurface variant="pill" interactive>
          <AnimatedPressable
            onPress={() => goBackToSettings(fallback)}
            accessibilityRole="button"
            accessibilityLabel={t("back")}
            className="h-10 w-10 items-center justify-center"
          >
            <Arrow size={18} strokeWidth={1.75} color={colors.ink} />
          </AnimatedPressable>
        </GlassSurface>
        <Text
          accessibilityRole="header"
          numberOfLines={1}
          className="flex-1 font-sans-bold text-[20px] text-ink"
        >
          {title}
        </Text>
        {right}
      </View>
      {scroll ? (
        <ScrollView
          className="flex-1"
          contentContainerClassName="mx-auto w-full max-w-[640px] gap-4 px-5 pt-1 pb-12"
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        <View className="mx-auto w-full max-w-[640px] flex-1 px-5">{children}</View>
      )}
      {footer ? <View style={{ paddingBottom: Math.max(insets.bottom, 12) }}>{footer}</View> : null}
    </SafeAreaView>
  );
}

export const SectionLabel = memo(function SectionLabel({
  text,
  danger = false,
}: {
  text: string;
  danger?: boolean;
}) {
  return (
    <Text
      accessibilityRole="header"
      className={cn(
        "ps-1 pt-2 font-sans-semibold text-[13px]",
        danger ? "text-danger" : "text-muted",
      )}
    >
      {text}
    </Text>
  );
});

export function RowGroup({ children }: { children: ReactNode }) {
  return (
    <GlassSurface variant="card" className="divide-y divide-divider">
      {children}
    </GlassSurface>
  );
}

interface ListRowProps {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
  danger?: boolean;
  chevron?: boolean;
}

export const ListRow = memo(function ListRow({
  title,
  subtitle,
  icon,
  trailing,
  onPress,
  danger = false,
  chevron = false,
}: ListRowProps) {
  const body = (
    <>
      {icon ? <View className="w-6 items-center">{icon}</View> : null}
      <View className="flex-1 gap-0.5">
        <Text
          className={cn(
            "font-sans-semibold text-[15px]",
            danger ? "text-danger" : "text-ink",
          )}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text className="font-sans text-[13px] leading-[19px] text-muted">{subtitle}</Text>
        ) : null}
      </View>
      {trailing}
      {chevron ? <DirChevron /> : null}
    </>
  );
  if (!onPress) {
    return <View className="min-h-[56px] flex-row items-center gap-3 p-4">{body}</View>;
  }
  return (
    <AnimatedPressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      className="min-h-[56px] flex-row items-center gap-3 p-4"
    >
      {body}
    </AnimatedPressable>
  );
});

export const ToggleRow = memo(function ToggleRow({
  title,
  subtitle,
  value,
  onChange,
  disabled = false,
}: {
  title: string;
  subtitle?: string;
  value: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}) {
  const colors = useThemeColors();
  return (
    <View className="min-h-[56px] flex-row items-center gap-3 p-4">
      <View className="flex-1 gap-0.5">
        <Text className="font-sans-semibold text-[15px] text-ink">{title}</Text>
        {subtitle ? (
          <Text className="font-sans text-[13px] leading-[19px] text-muted">{subtitle}</Text>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        accessibilityLabel={title}
        trackColor={{ false: colors.border, true: colors.brand }}
        thumbColor="#FFFFFF"
      />
    </View>
  );
});

export type PillTone = "success" | "warning" | "danger" | "info" | "neutral";

const PILL_STYLES: Record<PillTone, string> = {
  success: "bg-success-bg text-success",
  warning: "bg-warning-bg text-warning",
  danger: "bg-danger-bg text-danger",
  info: "bg-info-bg text-info",
  neutral: "bg-field text-text2",
};

export const Pill = memo(function Pill({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: PillTone;
}) {
  return (
    <Text
      className={cn(
        "overflow-hidden rounded-full px-2.5 py-1 font-sans-medium text-[12.5px]",
        PILL_STYLES[tone],
      )}
    >
      {label}
    </Text>
  );
});

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  return (
    <View className="items-center gap-2 px-6 py-12">
      <Text className="text-center font-sans-semibold text-[16px] text-ink">{title}</Text>
      {body ? (
        <Text className="text-center font-sans text-[14px] leading-[21px] text-muted">
          {body}
        </Text>
      ) : null}
      {action ? <View className="mt-3 self-stretch">{action}</View> : null}
    </View>
  );
}

export function ErrorState({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <EmptyState
      title={t("errorTitle")}
      body={t("genericError")}
      action={<SazButton variant="outline" label={t("retry")} onPress={onRetry} />}
    />
  );
}

interface QueryBoundaryProps<T> {
  query: UseQueryResult<T>;
  skeleton: ReactNode;
  children: (data: T) => ReactNode;
}

/** Skeleton while the first load runs, retry card on failure, children once data exists. */
export function QueryBoundary<T>({ query, skeleton, children }: QueryBoundaryProps<T>) {
  const retry = useCallback(() => void query.refetch(), [query]);
  if (query.data !== undefined) return <>{children(query.data)}</>;
  if (query.isError) return <ErrorState onRetry={retry} />;
  return <>{skeleton}</>;
}

interface ConfirmSheetProps {
  visible: boolean;
  title: string;
  body?: string;
  confirmLabel: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
  children?: ReactNode;
}

export function ConfirmSheet(props: ConfirmSheetProps) {
  return props.children ? <InputConfirmSheet {...props} /> : <NativeConfirm {...props} />;
}

/** Plain confirms use the platform alert; it opens each time `visible` turns true. */
function NativeConfirm({ visible, title, body, confirmLabel, destructive, onConfirm, onClose }: ConfirmSheetProps) {
  const latest = useRef({ onConfirm, onClose });
  latest.current = { onConfirm, onClose };

  useEffect(() => {
    if (!visible) return;
    let live = true;
    void confirmNative({ title, message: body, confirmLabel, destructive }).then((ok) => {
      if (!live) return;
      if (ok) latest.current.onConfirm();
      latest.current.onClose();
    });
    return () => {
      live = false;
    };
    // Re-open only on a new visible=true, not on copy changes while it is up.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  return null;
}

/** Confirms that need input (password, reason) stay a sheet. */
function InputConfirmSheet({
  visible,
  title,
  body,
  confirmLabel,
  destructive = false,
  loading = false,
  onConfirm,
  onClose,
  children,
}: ConfirmSheetProps) {
  const { t } = useTranslation();
  return (
    <AppSheet padded
      visible={visible}
      title={title}
      size="compact"
      onClose={loading ? () => undefined : onClose}
      footer={
        <View className="gap-2.5">
          <SazButton
            label={confirmLabel}
            loading={loading}
            onPress={onConfirm}
            className={destructive ? "bg-danger" : undefined}
          />
          <SazButton variant="outline" label={t("cancel")} disabled={loading} onPress={onClose} />
        </View>
      }
    >
      <View className="gap-3 pb-2">
        {body ? (
          <Text className="font-sans text-[14.5px] leading-[22px] text-text2">{body}</Text>
        ) : null}
        {children}
      </View>
    </AppSheet>
  );
}
