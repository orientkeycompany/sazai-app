import { router } from "expo-router";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { AuthCodeInput } from "@/components/ui/AuthCodeInput";
import { LabeledField } from "@/components/ui/LabeledField";
import { SazButton } from "@/components/ui/SazButton";
import { useBlockBackNavigation } from "@/core/navigation/useBlockBackNavigation";
import { authApi, formatApiError } from "@/data/api/authApi";
import { AuthError } from "@/data/models/auth";
import { AuthLayout } from "@/features/auth/AuthLayout";
import { AuthTextLink } from "@/features/auth/AuthPieces";
import {
  useSendTwoFactorMutation,
  useVerifyTwoFactorMutation,
} from "@/features/auth/useAuthMutations";
import { useSessionStore } from "@/state/sessionStore";
import { showToast } from "@/state/toastStore";

export function TwoFactorScreen() {
  const { t } = useTranslation();
  useBlockBackNavigation(true);
  const challenge = useSessionStore((s) => s.pendingChallenge);
  const setPendingChallenge = useSessionStore((s) => s.setPendingChallenge);

  const [code, setCode] = useState("");
  const [recovery, setRecovery] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const sendMutation = useSendTwoFactorMutation();
  const verifyMutation = useVerifyTwoFactorMutation();

  const busy = sendMutation.isPending || verifyMutation.isPending;

  const handleCancel = useCallback(async () => {
    if (busy) return;
    await authApi.clearChallenge();
    setPendingChallenge(null);
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(auth)/login");
    }
  }, [busy, setPendingChallenge]);

  const handleSendChannel = useCallback(
    (channel: string) => {
      if (!challenge || busy) return;
      setLocalError(null);
      sendMutation.mutate(
        { challengeId: challenge.challenge, channel },
        {
          onSuccess: () => {
            showToast(t("verificationCodeRequested"), { tone: "success" });
          },
          onError: async (error) => {
            showToast(formatApiError(error, t), { tone: "error" });
            if (
              error instanceof AuthError &&
              error.code === "challengeExpired"
            ) {
              setPendingChallenge(null);
              router.replace("/(auth)/login");
            }
          },
        },
      );
    },
    [busy, challenge, sendMutation, setPendingChallenge, t],
  );

  const handleVerify = useCallback(
    (submittedCode?: string) => {
      if (!challenge || busy) return;
      const value = (submittedCode ?? code).trim();
      if (recovery ? value.length === 0 : !/^\d{6}$/.test(value)) {
        setLocalError(
          recovery
            ? t("errRecoveryCodeRequired")
            : t("errTwoFactorCodeInvalid"),
        );
        return;
      }
      setLocalError(null);
      verifyMutation.mutate(
        { challengeId: challenge.challenge, code: value, recovery },
        {
          onError: async (error) => {
            showToast(formatApiError(error, t), { tone: "error" });
            if (
              error instanceof AuthError &&
              error.code === "challengeExpired"
            ) {
              setPendingChallenge(null);
              router.replace("/(auth)/login");
            }
          },
        },
      );
    },
    [busy, challenge, code, recovery, setPendingChallenge, t, verifyMutation],
  );

  if (!challenge) {
    return null;
  }

  const isPhone = challenge.factor === "phone";

  return (
    <AuthLayout
      title={t("twoFactor")}
      subtitle={
        recovery
          ? t("recoveryCodeHint")
          : isPhone
            ? t("phoneChallengeHint")
            : t("authenticatorChallengeHint")
      }
      heroIcon={recovery ? "lock" : "shield"}
      onBack={() => void handleCancel()}
      primaryAction={
        <SazButton
          pill
          label={t("signIn")}
          loading={verifyMutation.isPending}
          disabled={sendMutation.isPending}
          onPress={() => handleVerify()}
        />
      }
    >
      {isPhone && !recovery ? (
        <View className="gap-2.5">
          {challenge.channels.map((channel) => (
            <SazButton
              key={channel}
              variant="outline"
              label={
                channel === "sms"
                  ? t("sendChallengeSms")
                  : t("sendChallengeWhatsApp")
              }
              loading={sendMutation.isPending}
              disabled={verifyMutation.isPending}
              onPress={() => handleSendChannel(channel)}
            />
          ))}
        </View>
      ) : null}

      {recovery ? (
        <LabeledField
          label={t("savedRecoveryCode")}
          required
          value={code}
          onChangeText={(val) => {
            setCode(val);
            if (localError) setLocalError(null);
          }}
          autoCapitalize="none"
          autoCorrect={false}
          ltr
          returnKeyType="done"
          onSubmitEditing={() => handleVerify()}
          error={localError ?? undefined}
        />
      ) : (
        <AuthCodeInput
          value={code}
          length={6}
          onChange={(val) => {
            setCode(val);
            if (localError) setLocalError(null);
          }}
          error={localError ?? undefined}
          onComplete={handleVerify}
        />
      )}

      <View className="items-center">
        <AuthTextLink
          label={recovery ? t("twoFactorUseCode") : t("twoFactorUseRecovery")}
          disabled={busy}
          onPress={() => {
            setRecovery((prev) => !prev);
            setCode("");
            setLocalError(null);
          }}
        />
      </View>
    </AuthLayout>
  );
}
