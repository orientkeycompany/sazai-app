import { router } from "expo-router";
import { useThemeColors } from "@/features/settings/theme";
import { ArrowLeft, ArrowRight, KeyRound, ShieldCheck, ShieldOff } from "lucide-react-native";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { AuthCodeInput } from "@/components/ui/AuthCodeInput";
import { PasswordField } from "@/components/ui/PasswordField";
import { SazButton } from "@/components/ui/SazButton";
import { useBlockBackNavigation } from "@/core/navigation/useBlockBackNavigation";
import { formatApiError } from "@/data/api/httpClient";
import { useChangeAuthenticatorMutation } from "@/features/auth/useAuthMutations";
import { findLanguage } from "@/l10n/languages";
import { useSessionStore } from "@/state/sessionStore";
import { showToast } from "@/state/toastStore";

export function TwoFactorSetupScreen() {
  const colors = useThemeColors();
  const { t, i18n } = useTranslation();
  const isRtl = findLanguage(i18n.language).rtl;
  const user = useSessionStore((s) => s.user);
  const mutation = useChangeAuthenticatorMutation();

  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [secret, setSecret] = useState<string | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [localError, setLocalError] = useState<string | null>(null);

  const enabled = Boolean(user?.two_factor);
  const busy = mutation.isPending;
  useBlockBackNavigation(busy);

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(app)/(tabs)/settings");
    }
  }, []);

  const handleStart = useCallback(() => {
    if (!password) {
      setLocalError(t("errPasswordRequired"));
      return;
    }
    setLocalError(null);
    mutation.mutate(
      { action: "start", password },
      {
        onSuccess: (res) => {
          setSecret(res.secret ?? null);
          setCode("");
        },
        onError: (err) => {
          showToast(formatApiError(err, t), { tone: "error" });
        },
      },
    );
  }, [mutation, password, t]);

  const handleConfirm = useCallback(
    (submittedCode?: string) => {
      const val = (submittedCode ?? code).trim();
      if (!password) {
        setLocalError(t("errPasswordRequired"));
        return;
      }
      if (!/^\d{6}$/.test(val)) {
        setLocalError(t("errTwoFactorCodeInvalid"));
        return;
      }
      setLocalError(null);
      mutation.mutate(
        { action: "confirm", password, code: val },
        {
          onSuccess: (res) => {
            setSecret(null);
            setCode("");
            setPassword("");
            setRecoveryCodes(res.recovery_codes);
            showToast(t("twoFactorEnabledNotice"), { tone: "success" });
          },
          onError: (err) => {
            showToast(formatApiError(err, t), { tone: "error" });
          },
        },
      );
    },
    [code, mutation, password, t],
  );

  const handleRecoveryAction = useCallback(
    (action: "show" | "recovery") => {
      if (!password) {
        setLocalError(t("errPasswordRequired"));
        return;
      }
      setLocalError(null);
      mutation.mutate(
        { action, password },
        {
          onSuccess: (res) => {
            setRecoveryCodes(res.recovery_codes);
            showToast(
              action === "recovery"
                ? t("twoFactorCodesRegenerated")
                : t("twoFactorCodesShown"),
              { tone: "success" },
            );
          },
          onError: (err) => {
            showToast(formatApiError(err, t), { tone: "error" });
          },
        },
      );
    },
    [mutation, password, t],
  );

  const handleDisable = useCallback(() => {
    const val = code.trim();
    if (!password) {
      setLocalError(t("errPasswordRequired"));
      return;
    }
    if (!/^\d{6}$/.test(val)) {
      setLocalError(t("errTwoFactorCodeInvalid"));
      return;
    }
    setLocalError(null);
    mutation.mutate(
      { action: "disable", password, code: val },
      {
        onSuccess: () => {
          setPassword("");
          setCode("");
          setSecret(null);
          setRecoveryCodes([]);
          showToast(t("twoFactorDisabledNotice"), { tone: "success" });
        },
        onError: (err) => {
          showToast(formatApiError(err, t), { tone: "error" });
        },
      },
    );
  }, [code, mutation, password, t]);

  const activeAction = mutation.isPending ? mutation.variables?.action : undefined;

  return (
    <SafeAreaView className="flex-1 bg-page">
      <View className="flex-row items-center gap-3 border-b border-border bg-surface px-5 py-3">
        <AnimatedPressable
          onPress={handleBack}
          accessibilityRole="button"
          accessibilityLabel={t("back")}
          hitSlop={8}
          className="h-10 w-10 items-center justify-center rounded-full border border-border bg-surface"
        >
          {isRtl ? (
            <ArrowRight size={18} strokeWidth={1.75} color={colors.ink} />
          ) : (
            <ArrowLeft size={18} strokeWidth={1.75} color={colors.ink} />
          )}
        </AnimatedPressable>
        <Text
          accessibilityRole="header"
          className="flex-1 font-sans-semibold text-[17px] text-ink"
        >
          {t("twoFactor")}
        </Text>
        <View
          className={
            enabled
              ? "rounded-full bg-success-bg px-3 py-1"
              : "rounded-full bg-field px-3 py-1"
          }
        >
          <Text
            className={
              enabled
                ? "font-sans-semibold text-[12px] text-success"
                : "font-sans-medium text-[12px] text-muted"
            }
          >
            {enabled ? t("twoFactorActive") : t("twoFactorOff")}
          </Text>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName="mx-auto w-full max-w-[540px] gap-4 px-5 py-5 pb-12"
        keyboardShouldPersistTaps="handled"
      >
        {!enabled && !secret ? (
          <View className="gap-4 rounded-card border border-border bg-surface p-5">
            <View className="flex-row items-center gap-3">
              <View className="h-11 w-11 items-center justify-center rounded-full bg-brand-soft">
                <ShieldCheck size={22} strokeWidth={1.75} color={colors.brand} />
              </View>
              <View className="flex-1 gap-0.5">
                <Text className="font-sans-semibold text-[16px] text-ink">
                  {t("twoFactorSetupTitle")}
                </Text>
                <Text className="font-sans text-[13px] leading-5 text-muted">
                  {t("twoFactorSetupSubtitle")}
                </Text>
              </View>
            </View>

            <PasswordField
              label={t("password")}
              value={password}
              onChangeText={(val) => {
                setPassword(val);
                if (localError) setLocalError(null);
              }}
              placeholder={t("passwordHint")}
              error={localError ?? undefined}
            />

            <SazButton
              pill
              label={t("twoFactorStart")}
              loading={busy}
              onPress={handleStart}
            />
          </View>
        ) : null}

        {!enabled && secret ? (
          <View className="gap-4 rounded-card border border-border bg-surface p-5">
            <View className="flex-row items-center gap-2.5">
              <KeyRound size={20} strokeWidth={1.75} color={colors.brand} />
              <Text className="font-sans-semibold text-[15.5px] text-ink">
                {t("twoFactorSecretLabel")}
              </Text>
            </View>

            <Text className="font-sans text-[13.5px] leading-5 text-muted">
              {t("twoFactorSecretHint")}
            </Text>

            <View className="rounded-field border border-border bg-field px-4 py-3">
              <Text
                selectable
                style={{ writingDirection: "ltr" }}
                className="text-center font-num-semibold text-[15px] tracking-wider text-ink"
              >
                {secret}
              </Text>
            </View>

            <Text className="font-sans-medium text-[13.5px] text-text2">
              {t("authenticatorChallengeHint")}
            </Text>

            <AuthCodeInput
              value={code}
              length={6}
              onChange={(val) => {
                setCode(val);
                if (localError) setLocalError(null);
              }}
              onComplete={handleConfirm}
            />

            <SazButton
              pill
              label={t("twoFactorConfirm")}
              loading={busy}
              onPress={() => handleConfirm()}
            />
          </View>
        ) : null}

        {enabled ? (
          <View className="gap-4 rounded-card border border-border bg-surface p-5">
            <View className="gap-1">
              <Text className="font-sans-semibold text-[16px] text-ink">
                {t("twoFactorManageTitle")}
              </Text>
              <Text className="font-sans text-[13.5px] leading-5 text-muted">
                {t("twoFactorManageSubtitle")}
              </Text>
            </View>

            <PasswordField
              label={t("password")}
              value={password}
              onChangeText={(val) => {
                setPassword(val);
                if (localError) setLocalError(null);
              }}
              placeholder={t("passwordHint")}
              error={localError ?? undefined}
            />

            <View className="flex-row gap-2.5">
              <View className="flex-1">
                <SazButton
                  compact
                  variant="outline"
                  label={t("twoFactorShowCodes")}
                  loading={activeAction === "show"}
                  disabled={busy}
                  onPress={() => handleRecoveryAction("show")}
                />
              </View>
              <View className="flex-1">
                <SazButton
                  compact
                  variant="outline"
                  label={t("twoFactorRegenerate")}
                  loading={activeAction === "recovery"}
                  disabled={busy}
                  onPress={() => handleRecoveryAction("recovery")}
                />
              </View>
            </View>

            <View className="mt-2 gap-3 border-t border-divider pt-4">
              <View className="flex-row items-center gap-2">
                <ShieldOff size={18} strokeWidth={1.75} color={colors.danger} />
                <Text className="font-sans-semibold text-[14.5px] text-danger">
                  {t("twoFactorDisableTitle")}
                </Text>
              </View>
              <Text className="font-sans text-[13px] text-muted">
                {t("twoFactorDisableHint")}
              </Text>
              <AuthCodeInput
                value={code}
                length={6}
                onChange={(val) => {
                  setCode(val);
                  if (localError) setLocalError(null);
                }}
              />
              <SazButton
                variant="outline"
                label={t("twoFactorDisableAction")}
                loading={activeAction === "disable"}
                disabled={busy}
                onPress={handleDisable}
              />
            </View>
          </View>
        ) : null}

        {recoveryCodes.length > 0 ? (
          <View className="gap-3 rounded-card border border-border bg-surface p-5">
            <Text className="font-sans-semibold text-[15px] text-ink">
              {t("twoFactorRecoveryCodesTitle")}
            </Text>
            <Text className="font-sans text-[13px] text-muted">
              {t("twoFactorRecoveryCodesHint")}
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {recoveryCodes.map((rc) => (
                <View
                  key={rc}
                  className="rounded-lg border border-border bg-field px-3 py-2"
                >
                  <Text
                    selectable
                    style={{ writingDirection: "ltr" }}
                    className="font-num-medium text-[13px] text-ink"
                  >
                    {rc}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
