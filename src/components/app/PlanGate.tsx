import { router } from "expo-router";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { SazButton } from "@/components/ui/SazButton";
import { usePlanLocked } from "@/features/settings/hooks";
import { EmptyState } from "@/features/settings/ui";

/** Shows the upgrade prompt instead of a paid module's content when the workspace has no plan. */
export function PlanGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  if (!usePlanLocked()) return <>{children}</>;
  return (
    <EmptyState
      title={t("inbLockedTitle")}
      body={t("inbLockedBody")}
      action={<SazButton label={t("setSubscription")} onPress={() => router.push("/(app)/settings/billing")} />}
    />
  );
}
