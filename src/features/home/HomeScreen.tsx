import { router } from "expo-router";
import {
  ArrowLeftRight,
  CheckCircle2,
  Pencil,
  Plus,
} from "lucide-react-native";
import { memo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, Text, View } from "react-native";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { CurvedHeader } from "@/components/app/CurvedHeader";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { StaggeredItem } from "@/components/ui/StaggeredItem";
import { WorkspaceSwitcherSheet } from "@/features/workspaces/WorkspaceSwitcherSheet";
import { useSessionStore } from "@/state/sessionStore";

const DetailRow = memo(function DetailRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <View className="flex-row items-center justify-between gap-3 py-3">
      <Text className="font-sans text-[14px] text-muted">{label}</Text>
      <Text
        numberOfLines={1}
        className="flex-1 text-right font-sans-medium text-[14.5px] text-ink"
      >
        {value}
      </Text>
    </View>
  );
});

export function HomeScreen() {
  const { t } = useTranslation();
  const user = useSessionStore((s) => s.user);
  const [switcherOpen, setSwitcherOpen] = useState(false);

  if (!user) return null;

  return (
    <View className="flex-1 bg-white">
      <ScrollView className="flex-1" contentContainerClassName="pb-28">
        <CurvedHeader />

        <View className="mx-auto -mt-3 w-full max-w-[640px] gap-4 px-5">
          <StaggeredItem index={0}>
            <GlassSurface variant="card" className="p-4">
              <View className="flex-row items-center justify-between gap-3 border-b border-divider pb-3.5">
                <View className="flex-1 gap-0.5">
                  <Text
                    numberOfLines={1}
                    className="font-sans-semibold text-[16.5px] text-ink"
                  >
                    {user.name}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={{ writingDirection: "ltr" }}
                    className="font-sans text-[13.5px] text-muted"
                  >
                    {user.email}
                  </Text>
                </View>
                {user.email_verified ? (
                  <View className="flex-row items-center gap-1 rounded-full bg-success-bg px-2.5 py-1">
                    <CheckCircle2 size={13} strokeWidth={2} color="#15803D" />
                    <Text className="font-sans-medium text-[12px] text-success">
                      {t("homeVerified")}
                    </Text>
                  </View>
                ) : null}
              </View>

              <View className="divide-y divide-divider pt-1">
                <DetailRow
                  label={t("homeWorkspace")}
                  value={user.workspace_name ?? t("homeNoWorkspace")}
                />
                {user.workspace_plan_name || user.workspace_plan ? (
                  <DetailRow
                    label={t("homePlan")}
                    value={
                      user.workspace_plan_name ?? user.workspace_plan ?? "-"
                    }
                  />
                ) : null}
                {user.workspace_role ? (
                  <DetailRow
                    label={t("homeRole")}
                    value={user.workspace_role}
                  />
                ) : null}
                {user.workspace_currency ? (
                  <DetailRow
                    label={t("homeCurrency")}
                    value={user.workspace_currency}
                  />
                ) : null}
              </View>

              <View className="mt-2 gap-2 border-t border-divider pt-3">
                <View className="flex-row gap-2">
                  <AnimatedPressable
                    onPress={() => setSwitcherOpen(true)}
                    accessibilityRole="button"
                    accessibilityLabel={t("switchWorkspace")}
                    className="flex-1 flex-row items-center justify-center gap-1.5 rounded-full border border-border bg-surface-soft px-3 py-2.5"
                  >
                    <ArrowLeftRight
                      size={14}
                      strokeWidth={1.85}
                      color="#6A54D8"
                    />
                    <Text
                      numberOfLines={1}
                      className="font-sans-semibold text-[13px] text-ink"
                    >
                      {t("switchWorkspace")}
                    </Text>
                  </AnimatedPressable>

                  {user.can_set_up_workspace ? (
                    <AnimatedPressable
                      onPress={() => router.push("/(app)/workspace-edit")}
                      accessibilityRole="button"
                      accessibilityLabel={t("editWorkspace")}
                      className="flex-1 flex-row items-center justify-center gap-1.5 rounded-full border border-border bg-surface-soft px-3 py-2.5"
                    >
                      <Pencil size={14} strokeWidth={1.85} color="#6A54D8" />
                      <Text
                        numberOfLines={1}
                        className="font-sans-semibold text-[13px] text-ink"
                      >
                        {t("editWorkspace")}
                      </Text>
                    </AnimatedPressable>
                  ) : (
                    <AnimatedPressable
                      onPress={() => router.push("/(app)/workspace-new")}
                      accessibilityRole="button"
                      accessibilityLabel={t("createWorkspaceTitle")}
                      className="flex-1 flex-row items-center justify-center gap-1.5 rounded-full border border-brand/30 bg-brand-soft/75 px-3 py-2.5"
                    >
                      <Plus size={14} strokeWidth={2} color="#6A54D8" />
                      <Text
                        numberOfLines={1}
                        className="font-sans-semibold text-[13px] text-brand-dark"
                      >
                        {t("createWorkspaceTitle")}
                      </Text>
                    </AnimatedPressable>
                  )}
                </View>

                {user.can_set_up_workspace ? (
                  <AnimatedPressable
                    onPress={() => router.push("/(app)/workspace-new")}
                    accessibilityRole="button"
                    accessibilityLabel={t("createWorkspaceTitle")}
                    className="flex-row items-center justify-center gap-1.5 rounded-full border border-brand/30 bg-brand-soft/75 px-3 py-2.5"
                  >
                    <Plus size={14} strokeWidth={2} color="#6A54D8" />
                    <Text
                      numberOfLines={1}
                      className="font-sans-semibold text-[13px] text-brand-dark"
                    >
                      {t("createWorkspaceTitle")}
                    </Text>
                  </AnimatedPressable>
                ) : null}
              </View>
            </GlassSurface>
          </StaggeredItem>
        </View>
      </ScrollView>

      <WorkspaceSwitcherSheet
        visible={switcherOpen}
        onClose={() => setSwitcherOpen(false)}
      />
    </View>
  );
}
