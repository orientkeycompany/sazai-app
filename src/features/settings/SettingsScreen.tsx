import Constants from "expo-constants";
import { router, type Href } from "expo-router";
import {
  ArrowLeftRight,
  Bell,
  Building2,
  CircleUser,
  CreditCard,
  FileDown,
  Globe,
  History,
  LayoutList,
  LifeBuoy,
  LogOut,
  MessageSquareReply,
  Palette,
  Plug,
  Plus,
  ShieldCheck,
  Siren,
  Smartphone,
  Tag,
  Timer,
  Trash2,
  Truck,
  Users,
  Workflow,
  type LucideIcon,
} from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { LanguageButton } from "@/components/ui/LanguagePicker";
import { StaggeredItem } from "@/components/ui/StaggeredItem";
import { useSignOutMutation } from "@/features/auth/useAuthMutations";
import { useAppearanceStore } from "@/features/settings/appearanceStore";
import {
  ConfirmSheet,
  ICON,
  ListRow,
  Pill,
  RowGroup,
  SectionLabel,
  useIsRtl,
} from "@/features/settings/ui";
import { useThemeColors } from "@/features/settings/theme";
import { WorkspaceSwitcherSheet } from "@/features/workspaces/WorkspaceSwitcherSheet";
import { useSessionStore } from "@/state/sessionStore";
import Animated from "react-native-reanimated";
import { dockBottomPadding, useDockScroll } from "@/core/ui/dockScroll";
import { rtlFlipStyle } from "@/core/ui/rtlScroll";
import { roleLabel } from "@/features/settings/roles";

const go = (href: string) => () => router.push(href as Href);

function ThemedIcon({ Icon, danger, flipRtl }: { Icon: LucideIcon; danger: boolean; flipRtl?: boolean }) {
  const colors = useThemeColors();
  const isRtl = useIsRtl();
  return (
    <View style={flipRtl ? rtlFlipStyle(isRtl) : undefined}>
      <Icon size={ICON.size} strokeWidth={ICON.strokeWidth} color={danger ? colors.danger : colors.text2} />
    </View>
  );
}

function icon(Icon: LucideIcon, danger = false, flipRtl = false) {
  return <ThemedIcon Icon={Icon} danger={danger} flipRtl={flipRtl} />;
}

export function SettingsScreen() {
  const onDockScroll = useDockScroll();
  const dockInsets = useSafeAreaInsets();
  const { t } = useTranslation();
  const user = useSessionStore((s) => s.user);
  const themeMode = useAppearanceStore((s) => s.mode);
  const signOut = useSignOutMutation();
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);

  if (!user) return null;

  const isOwner = user.workspace_role === "owner";
  const locked = Boolean(user.workspace_id) && !user.workspace_subscribed;
  const lockPill = locked ? <Pill label={t("setPlanNeeded")} tone="warning" /> : undefined;
  const modeLabel =
    themeMode === "dark" ? t("themeDark") : themeMode === "light" ? t("themeLight") : t("themeSystem");
  const version = Constants.expoConfig?.version ?? "0.1.0";

  return (
    <SafeAreaView edges={["top", "left", "right"]} className="flex-1 bg-page">
      <Animated.ScrollView
        onScroll={onDockScroll}
        scrollEventThrottle={16}
        style={{ flex: 1 }}
        contentContainerStyle={{ width: "100%", gap: 12, paddingHorizontal: 20, paddingTop: 16, paddingBottom: dockBottomPadding(dockInsets.bottom) }}
      >
        <Text accessibilityRole="header" className="font-sans-bold text-[24px] text-ink">
          {t("tabSettings")}
        </Text>

        <StaggeredItem index={1}>
          <RowGroup>
            <ListRow
              title={user.name}
              subtitle={user.email}
              icon={icon(CircleUser)}
              trailing={user.workspace_role ? <Pill label={roleLabel(user.workspace_role, t)} /> : undefined}
              onPress={go("/(app)/settings/profile")}
            />
            <ListRow
              title={t("switchWorkspace")}
              subtitle={user.workspace_name ?? t("homeNoWorkspace")}
              icon={icon(ArrowLeftRight)}
              onPress={() => setSwitcherOpen(true)}
            />
            <ListRow
              title={t("createWorkspaceTitle")}
              icon={icon(Plus)}
              chevron
              onPress={go("/(app)/workspace-new")}
            />
          </RowGroup>
        </StaggeredItem>

        <SectionLabel text={t("setYourPrefs")} />
        <StaggeredItem index={2}>
          <RowGroup>
            <ListRow
              title={t("setGeneral")}
              subtitle={t("setGeneralSub")}
              icon={icon(CircleUser)}
              chevron
              onPress={go("/(app)/settings/profile")}
            />
            <ListRow
              title={t("setAppearance")}
              subtitle={modeLabel}
              icon={icon(Palette)}
              chevron
              onPress={go("/(app)/settings/appearance")}
            />
            <ListRow title={t("appLanguage")} icon={icon(Globe)} trailing={<LanguageButton />} />
            <ListRow
              title={t("setNotificationPrefs")}
              icon={icon(Bell)}
              chevron
              onPress={go("/(app)/settings/notifications")}
            />
          </RowGroup>
        </StaggeredItem>

        <SectionLabel text={t("setInbox")} />
        <StaggeredItem index={3}>
          <RowGroup>
            <ListRow title={t("xInboxTitle")} icon={icon(LayoutList, false, true)} trailing={lockPill} chevron onPress={go("/(app)/settings/team-inboxes")} />
            <ListRow title={t("savedReplies")} icon={icon(MessageSquareReply, false, true)} trailing={lockPill} chevron onPress={go("/(app)/settings/saved-replies")} />
            <ListRow title={t("xMacroTitle")} icon={icon(Workflow)} trailing={lockPill} chevron onPress={go("/(app)/settings/macros")} />
            <ListRow title={t("xTktTypesTitle")} icon={icon(Tag)} trailing={lockPill} chevron onPress={go("/(app)/settings/tickets")} />
            <ListRow title={t("xSlaTitle")} icon={icon(Timer)} trailing={lockPill} chevron onPress={go("/(app)/settings/sla")} />
          </RowGroup>
        </StaggeredItem>

        <SectionLabel text={t("setCompany")} />
        <StaggeredItem index={4}>
          <RowGroup>
            <ListRow title={t("setCompanyDetails")} icon={icon(Building2)} chevron onPress={go("/(app)/workspace-edit")} />
            <ListRow title={t("setTeam")} icon={icon(Users)} chevron onPress={go("/(app)/settings/team")} />
            <ListRow title={t("xDeliveryTitle")} icon={icon(Truck, false, true)} chevron onPress={go("/(app)/settings/delivery")} />
          </RowGroup>
        </StaggeredItem>

        <SectionLabel text={t("setIntegrations")} />
        <StaggeredItem index={5}>
          <RowGroup>
            <ListRow title={t("xApiTitle")} icon={icon(Plug)} trailing={lockPill} chevron onPress={go("/(app)/settings/integrations")} />
          </RowGroup>
        </StaggeredItem>

        <SectionLabel text={t("setBilling")} />
        <StaggeredItem index={6}>
          <RowGroup>
            <ListRow title={t("setSubscription")} icon={icon(CreditCard)} chevron onPress={go("/(app)/settings/billing")} />
          </RowGroup>
        </StaggeredItem>

        <SectionLabel text={t("setSecurity")} />
        <StaggeredItem index={7}>
          <RowGroup>
            <ListRow
              title={t("setSecurity")}
              subtitle={t("setSecuritySub")}
              icon={icon(ShieldCheck)}
              trailing={user.two_factor ? <Pill label={t("setTwoFactorOn")} tone="success" /> : undefined}
              chevron
              onPress={go("/(app)/settings/security")}
            />
            <ListRow title={t("setSessions")} icon={icon(Smartphone)} chevron onPress={go("/(app)/settings/sessions")} />
            {isOwner ? (
              <ListRow title={t("xSecTitle")} subtitle={t("secCenterSub")} icon={icon(Siren)} chevron onPress={go("/(app)/settings/security-center")} />
            ) : null}
            {isOwner ? (
              <ListRow title={t("xAuditTitle")} subtitle={t("secAuditSub")} icon={icon(History)} chevron onPress={go("/(app)/settings/audit-logs")} />
            ) : null}
          </RowGroup>
        </StaggeredItem>

        <SectionLabel text={t("setData")} />
        <StaggeredItem index={8}>
          <RowGroup>
            <ListRow title={t("setExport")} subtitle={t("setExportSub")} icon={icon(FileDown)} chevron onPress={go("/(app)/settings/export")} />
          </RowGroup>
        </StaggeredItem>

        <SectionLabel text={t("setSupport")} />
        <StaggeredItem index={9}>
          <RowGroup>
            <ListRow title={t("setHelp")} icon={icon(LifeBuoy)} chevron onPress={go("/(app)/settings/feedback")} />
          </RowGroup>
        </StaggeredItem>

        <SectionLabel text={t("setDanger")} danger />
        <StaggeredItem index={10}>
          <RowGroup>
            <ListRow title={t("logout")} icon={icon(LogOut, true, true)} danger onPress={() => setSignOutOpen(true)} />
            <ListRow
              title={t("setDeleteAccount")}
              subtitle={t("setDeleteAccountSub")}
              icon={icon(Trash2, true)}
              danger
              onPress={go("/(app)/settings/danger-zone")}
            />
          </RowGroup>
        </StaggeredItem>

        <View className="items-center pt-3">
          <Text style={{ fontVariant: ["tabular-nums"] }} className="font-num text-[12.5px] text-muted">
            {t("appVersion", { version })}
          </Text>
        </View>
      </Animated.ScrollView>

      <WorkspaceSwitcherSheet visible={switcherOpen} onClose={() => setSwitcherOpen(false)} />
      <ConfirmSheet
        visible={signOutOpen}
        title={t("setSignOutTitle")}
        body={t("setSignOutBody")}
        confirmLabel={t("logout")}
        destructive
        loading={signOut.isPending}
        onConfirm={() => signOut.mutate()}
        onClose={() => setSignOutOpen(false)}
      />
    </SafeAreaView>
  );
}
