import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useThemeColors } from "@/features/settings/theme";
import { router } from "expo-router";
import { Building2, Check, Pencil, Plus } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, ScrollView, Text, View } from "react-native";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { StaggeredItem } from "@/components/ui/StaggeredItem";
import { AppSheet } from "@/components/ui/AppSheet";
import { SazButton } from "@/components/ui/SazButton";
import { SkeletonWorkspaceList } from "@/components/ui/Skeleton";
import { cn } from "@/core/utils/cn";
import { formatApiError } from "@/data/api/httpClient";
import { workspaceApi } from "@/data/api/workspaceApi";
import { useSessionStore } from "@/state/sessionStore";
import { showToast } from "@/state/toastStore";

interface WorkspaceSwitcherSheetProps {
  visible: boolean;
  onClose: () => void;
}

export function WorkspaceSwitcherSheet({
  visible,
  onClose,
}: WorkspaceSwitcherSheetProps) {
  const colors = useThemeColors();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const user = useSessionStore((s) => s.user);
  const setAuthenticated = useSessionStore((s) => s.setAuthenticated);

  const listQuery = useQuery({
    queryKey: ["workspaces", user?.id ?? 0],
    queryFn: workspaceApi.listWorkspaces,
    enabled: visible,
    staleTime: 5 * 60_000,
  });

  const switchMutation = useMutation({
    mutationFn: (id: number) => workspaceApi.switchWorkspace(id),
    onSuccess: (updated) => {
      queryClient.clear();
      setAuthenticated(updated);
      onClose();
      if (updated.workspace_name) {
        showToast(t("workspaceSwitched", { name: updated.workspace_name }), { tone: "success" });
      }
      router.replace("/(app)/(tabs)/home");
    },
    onError: (err) => {
      showToast(formatApiError(err, t), { tone: "error" });
    },
  });

  const entries = listQuery.data ?? [];
  const canEdit = Boolean(user?.can_set_up_workspace);

  return (
    <AppSheet
      visible={visible}
      title={t("workspacesTitle")}
      size="compact"
      onClose={onClose}
      footer={
        <View className="gap-2.5">
          {canEdit ? (
            <SazButton
              variant="outline"
              label={t("editWorkspace")}
              disabled={switchMutation.isPending}
              onPress={() => {
                onClose();
                setTimeout(() => router.push("/(app)/workspace-edit"), 60);
              }}
              icon={<Pencil size={16} strokeWidth={1.85} color={colors.ink} />}
            />
          ) : null}
          <SazButton
            pill
            label={t("createWorkspaceTitle")}
            disabled={switchMutation.isPending}
            onPress={() => {
              onClose();
              setTimeout(() => router.push("/(app)/workspace-new"), 60);
            }}
            icon={<Plus size={17} strokeWidth={2} color="#FFFFFF" />}
          />
        </View>
      }
    >
      <ScrollView bounces={false} contentContainerClassName="gap-2.5 px-5 py-4">
        {listQuery.isPending && !listQuery.data ? (
          <SkeletonWorkspaceList rows={2} />
        ) : null}

        {entries.map((entry, entryIndex) => {
          const active = entry.isCurrent || entry.id === user?.workspace_id;
          const switchingThis =
            switchMutation.isPending && switchMutation.variables === entry.id;

          return (
            <StaggeredItem key={entry.id} index={entryIndex}>
              <AnimatedPressable
                onPress={() => {
                  if (active || switchMutation.isPending) return;
                  switchMutation.mutate(entry.id);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                className={cn(
                  "flex-row items-center gap-3 rounded-[18px] border px-4 py-3.5",
                  active
                    ? "border-brand bg-brand-soft/60"
                    : "border-border bg-surface",
                )}
              >
                <View
                  className={cn(
                    "h-10 w-10 items-center justify-center rounded-full",
                    active ? "bg-brand" : "bg-field",
                  )}
                >
                  <Building2
                    size={18}
                    strokeWidth={1.85}
                    color={active ? "#FFFFFF" : colors.text2}
                  />
                </View>

                <View className="flex-1 gap-0.5">
                  <Text
                    numberOfLines={1}
                    className="font-sans-semibold text-[15px] text-ink"
                  >
                    {entry.name}
                  </Text>
                  {entry.roleLabel ? (
                    <Text
                      numberOfLines={1}
                      className="font-sans text-[12.5px] text-muted"
                    >
                      {entry.roleLabel}
                    </Text>
                  ) : null}
                </View>

                {switchingThis ? (
                  <ActivityIndicator size="small" color={colors.brand} />
                ) : active ? (
                  <View className="h-6 w-6 items-center justify-center rounded-full bg-brand">
                    <Check size={14} strokeWidth={2.5} color="#FFFFFF" />
                  </View>
                ) : null}
              </AnimatedPressable>
            </StaggeredItem>
          );
        })}

        {!listQuery.isLoading && !listQuery.error && entries.length === 0 ? (
          <Text className="py-6 text-center font-sans text-[14px] text-muted">
            {t("workspacesEmpty")}
          </Text>
        ) : null}
      </ScrollView>
    </AppSheet>
  );
}
