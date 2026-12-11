import { router } from "expo-router";
import {
  ArrowLeftRight,
  Building2,
  ChevronRight,
  LogOut,
  Pencil,
  Plus,
  ShieldCheck,
} from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { StaggeredItem } from "@/components/ui/StaggeredItem";
import { LanguageButton } from "@/components/ui/LanguagePicker";
import { SazButton } from "@/components/ui/SazButton";
import { useSignOutMutation } from "@/features/auth/useAuthMutations";
import { WorkspaceSwitcherSheet } from "@/features/workspaces/WorkspaceSwitcherSheet";
import { useSessionStore } from "@/state/sessionStore";

export function SettingsScreen() {
  const { t } = useTranslation();
  const user = useSessionStore((s) => s.user);
  const signOutMutation = useSignOutMutation();
  const [switcherOpen, setSwitcherOpen] = useState(false);

  if (!user) return null;

  const twoFactorOn = Boolean(user.two_factor);
  const canEditWorkspace = Boolean(user.can_set_up_workspace);

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-white">
      <ScrollView
        className="flex-1"
        contentContainerClassName="mx-auto w-full max-w-[640px] gap-4 px-5 pt-4 pb-28"
      >
        <Text
          accessibilityRole="header"
          className="font-sans-bold text-[24px] text-ink"
        >
          {t("tabSettings")}
        </Text>

        <StaggeredItem index={1}>
          <GlassSurface variant="card" className="p-4 gap-1">
            <Text className="font-sans-semibold text-[16px] text-ink">
              {user.name}
            </Text>
            <Text
              style={{ writingDirection: "ltr" }}
              className="font-sans text-[13.5px] text-muted"
            >
              {user.email}
            </Text>
          </GlassSurface>
        </StaggeredItem>

        <StaggeredItem index={2}>
          <GlassSurface variant="card" className="divide-y divide-divider">
            <AnimatedPressable
              onPress={() => setSwitcherOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={t("switchWorkspace")}
              className="flex-row items-center gap-3 p-4"
            >
              <View className="h-10 w-10 items-center justify-center rounded-full bg-brand-soft">
                <Building2 size={20} strokeWidth={1.75} color="#6A54D8" />
              </View>
              <View className="flex-1 gap-0.5">
                <Text className="font-sans-semibold text-[15px] text-ink">
                  {t("switchWorkspace")}
                </Text>
                <Text
                  numberOfLines={1}
                  className="font-sans text-[13px] text-muted"
                >
                  {user.workspace_name ?? t("homeNoWorkspace")}
                </Text>
              </View>
              <ArrowLeftRight size={17} strokeWidth={1.75} color="#8A87A0" />
            </AnimatedPressable>

            {canEditWorkspace ? (
              <AnimatedPressable
                onPress={() => router.push("/(app)/workspace-edit")}
                accessibilityRole="button"
                accessibilityLabel={t("editWorkspace")}
                className="flex-row items-center gap-3 p-4"
              >
                <View className="h-10 w-10 items-center justify-center rounded-full bg-brand-soft">
                  <Pencil size={18} strokeWidth={1.75} color="#6A54D8" />
                </View>
                <Text className="flex-1 font-sans-semibold text-[15px] text-ink">
                  {t("editWorkspace")}
                </Text>
                <ChevronRight size={18} strokeWidth={1.75} color="#8A87A0" />
              </AnimatedPressable>
            ) : null}

            <AnimatedPressable
              onPress={() => router.push("/(app)/workspace-new")}
              accessibilityRole="button"
              accessibilityLabel={t("createWorkspaceTitle")}
              className="flex-row items-center gap-3 p-4"
            >
              <View className="h-10 w-10 items-center justify-center rounded-full bg-brand-soft">
                <Plus size={19} strokeWidth={1.85} color="#6A54D8" />
              </View>
              <Text className="flex-1 font-sans-semibold text-[15px] text-ink">
                {t("createWorkspaceTitle")}
              </Text>
              <ChevronRight size={18} strokeWidth={1.75} color="#8A87A0" />
            </AnimatedPressable>
          </GlassSurface>
        </StaggeredItem>

        <StaggeredItem index={3}>
          <GlassSurface variant="card">
            <AnimatedPressable
              onPress={() => router.push("/(app)/security")}
              accessibilityRole="button"
              accessibilityLabel={t("twoFactor")}
              className="flex-row items-center gap-3 p-4"
            >
              <View className="h-10 w-10 items-center justify-center rounded-full bg-brand-soft">
                <ShieldCheck size={20} strokeWidth={1.75} color="#6A54D8" />
              </View>
              <View className="flex-1 gap-0.5">
                <Text className="font-sans-semibold text-[15px] text-ink">
                  {t("twoFactor")}
                </Text>
                <Text className="font-sans text-[13px] text-muted">
                  {twoFactorOn ? t("twoFactorActive") : t("twoFactorOff")}
                </Text>
              </View>
              <ChevronRight size={18} strokeWidth={1.75} color="#8A87A0" />
            </AnimatedPressable>
          </GlassSurface>
        </StaggeredItem>

        <StaggeredItem index={4}>
          <GlassSurface
            variant="card"
            className="flex-row items-center justify-between gap-3 p-4"
          >
            <Text className="font-sans-semibold text-[15px] text-ink">
              {t("chooseLanguage")}
            </Text>
            <LanguageButton />
          </GlassSurface>
        </StaggeredItem>

        <StaggeredItem index={5}>
          <SazButton
            variant="outline"
            label={t("signOut")}
            loading={signOutMutation.isPending}
            onPress={() => signOutMutation.mutate()}
            icon={<LogOut size={17} strokeWidth={1.75} color="#B91C1C" />}
          />
        </StaggeredItem>
      </ScrollView>

      <WorkspaceSwitcherSheet
        visible={switcherOpen}
        onClose={() => setSwitcherOpen(false)}
      />
    </SafeAreaView>
  );
}
