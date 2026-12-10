import { useCallback, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { AppState, Text, View } from "react-native";

import { SazButton } from "@/components/ui/SazButton";
import { useBlockBackNavigation } from "@/core/navigation/useBlockBackNavigation";
import { formatApiError } from "@/data/api/authApi";
import { AuthLayout } from "@/features/auth/AuthLayout";
import { AuthEmailCard, AuthTextLink } from "@/features/auth/AuthPieces";
import {
  useRefreshSessionMutation,
  useResendVerificationMutation,
  useSignOutMutation,
} from "@/features/auth/useAuthMutations";
import { useSessionStore } from "@/state/sessionStore";
import { showToast } from "@/state/toastStore";

const STEP_KEYS = ["verifyStepOpen", "verifyStepTap", "verifyStepReturn"] as const;

export function VerifyEmailScreen() {
  const { t } = useTranslation();
  useBlockBackNavigation(true);
  const user = useSessionStore((s) => s.user);

  const refreshMutation = useRefreshSessionMutation();
  const resendMutation = useResendVerificationMutation();
  const signOutMutation = useSignOutMutation();

  const busy =
    refreshMutation.isPending ||
    resendMutation.isPending ||
    signOutMutation.isPending;

  const checkVerification = useCallback(
    (showPendingNotice = false) => {
      if (busy) return;
      refreshMutation.mutate(undefined, {
        onSuccess: (updated) => {
          if (showPendingNotice && !updated.email_verified) {
            showToast(t("emailVerificationPending"), { tone: "info" });
          }
        },
        onError: (err) => {
          showToast(formatApiError(err, t), { tone: "error" });
        },
      });
    },
    [busy, refreshMutation, t],
  );

  useEffect(() => {
    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        refreshMutation.mutate();
      }
    });
    return () => sub.remove();
  }, [refreshMutation]);

  const handleResend = useCallback(() => {
    if (busy) return;
    resendMutation.mutate(undefined, {
      onSuccess: () => {
        showToast(t("verificationEmailRequested"), { tone: "success" });
      },
      onError: (err) => {
        showToast(formatApiError(err, t), { tone: "error" });
      },
    });
  }, [busy, resendMutation, t]);

  return (
    <AuthLayout
      title={t("verifyEmailTitle")}
      subtitle={t("emailVerificationHint")}
      heroIcon="mail"
      showBack={false}
      primaryAction={
        <SazButton
          pill
          label={t("checkEmailVerification")}
          loading={refreshMutation.isPending}
          disabled={resendMutation.isPending || signOutMutation.isPending}
          onPress={() => checkVerification(true)}
        />
      }
      footer={
        <View className="items-center gap-0.5">
          <AuthTextLink
            label={t("resendVerificationEmail")}
            disabled={busy}
            onPress={handleResend}
          />
          <AuthTextLink
            label={t("signOut")}
            disabled={busy}
            onPress={() => signOutMutation.mutate()}
          />
        </View>
      }
    >
      {user ? <AuthEmailCard email={user.email} /> : null}

      <View className="mt-2 gap-3">
        {STEP_KEYS.map((key, index) => (
          <View key={key} className="flex-row items-center gap-3">
            <View className="h-6 w-6 items-center justify-center rounded-full bg-brand-soft">
              <Text
                style={{ fontVariant: ["tabular-nums"] }}
                className="font-num-semibold text-[12.5px] text-brand-dark"
              >
                {index + 1}
              </Text>
            </View>
            <Text className="flex-1 font-sans text-[14.5px] leading-5 text-text2">
              {t(key)}
            </Text>
          </View>
        ))}
      </View>
    </AuthLayout>
  );
}
