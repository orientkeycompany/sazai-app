import { router } from "expo-router";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { KeyRound, MessageCircle, MessageSquareText, Smartphone } from "lucide-react-native";
import { Text, View } from "react-native";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { AuthCodeInput } from "@/components/ui/AuthCodeInput";
import { LabeledField } from "@/components/ui/LabeledField";
import { SazButton } from "@/components/ui/SazButton";
import { useCountdown } from "@/core/hooks/useCountdown";
import { useBlockBackNavigation } from "@/core/navigation/useBlockBackNavigation";
import { cn } from "@/core/utils/cn";
import { authApi, formatApiError } from "@/data/api/authApi";
import { AuthError } from "@/data/models/auth";
import { AuthLayout } from "@/features/auth/AuthLayout";
import {
  useSendTwoFactorMutation,
  useVerifyTwoFactorMutation,
} from "@/features/auth/useAuthMutations";
import { useThemeColors } from "@/features/settings/theme";
import { useSessionStore } from "@/state/sessionStore";
import { showToast } from "@/state/toastStore";

export function TwoFactorScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  useBlockBackNavigation(true);
  const [cooldown, startCooldown] = useCountdown();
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
            startCooldown(30);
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
    [busy, challenge, sendMutation, setPendingChallenge, startCooldown, t],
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
      <View accessibilityRole="tablist" className="flex-row gap-1 rounded-full bg-field p-1">
        {[false, true].map((isRecovery) => {
          const active = recovery === isRecovery;
          const Icon = isRecovery ? KeyRound : Smartphone;
          return (
            <AnimatedPressable
              key={String(isRecovery)}
              disabled={busy}
              onPress={() => {
                if (active) return;
                setRecovery(isRecovery);
                setCode("");
                setLocalError(null);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              className={cn(
                "min-h-[42px] flex-1 flex-row items-center justify-center gap-1.5 rounded-full",
                active && "bg-surface",
              )}
            >
              <Icon size={16} strokeWidth={1.9} color={active ? colors.brand : colors.muted} />
              <Text className={cn("font-sans-semibold text-[13.5px]", active ? "text-ink" : "text-muted")}>
                {isRecovery ? t("tfaTabRecovery") : t("tfaTabCode")}
              </Text>
            </AnimatedPressable>
          );
        })}
      </View>

      {isPhone && !recovery ? (
        <View className="flex-row gap-2.5">
          {challenge.channels.map((channel) => {
            const Icon = channel === "whatsapp" ? MessageCircle : MessageSquareText;
            return (
              <View key={channel} className="flex-1">
                <SazButton
                  compact
                  variant="outline"
                  label={
                    cooldown > 0
                      ? t("resendCodeCooldown", { seconds: cooldown })
                      : channel === "sms"
                        ? t("sendChallengeSms")
                        : t("sendChallengeWhatsApp")
                  }
                  icon={cooldown > 0 ? undefined : <Icon size={16} strokeWidth={1.9} color={colors.brand} />}
                  loading={sendMutation.isPending && sendMutation.variables?.channel === channel}
                  disabled={verifyMutation.isPending || cooldown > 0}
                  onPress={() => handleSendChannel(channel)}
                />
              </View>
            );
          })}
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

    </AuthLayout>
  );
}
