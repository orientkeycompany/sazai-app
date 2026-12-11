import { MessageCircle, MessageSquareText } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { AppSheet } from "@/components/ui/AppSheet";
import { AuthCodeInput } from "@/components/ui/AuthCodeInput";
import { LabeledField } from "@/components/ui/LabeledField";
import { PasswordField } from "@/components/ui/PasswordField";
import { SazButton } from "@/components/ui/SazButton";
import { useCountdown } from "@/core/hooks/useCountdown";
import { useBlockBackNavigation } from "@/core/navigation/useBlockBackNavigation";
import { cn } from "@/core/utils/cn";
import { settingsApi } from "@/data/api/settingsApi";
import { useSettingsMutation } from "@/features/settings/hooks";
import { useThemeColors } from "@/features/settings/theme";
import { RecoveryCodes } from "@/features/security/RecoveryCodes";
import { useSessionStore } from "@/state/sessionStore";
import { showToast } from "@/state/toastStore";

export type PhoneMode = "on" | "off" | null;

const E164 = /^\+[1-9][0-9]{6,14}$/;
const RESEND_SECONDS = 30;

interface Props {
  mode: PhoneMode;
  channels: string[];
  onClose: () => void;
}

/** Turn phone (SMS / WhatsApp) verification on or off: details, code, then recovery codes. */
export function PhoneFactorSheet({ mode, channels, onClose }: Props) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const setAuthenticated = useSessionStore((s) => s.setAuthenticated);
  const refreshUser = useSessionStore((s) => s.refreshUser);
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [channel, setChannel] = useState(channels[0] ?? "sms");
  const [code, setCode] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);
  const [sent, setSent] = useState(false);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [errors, setErrors] = useState<{ password?: string; phone?: string; code?: string }>({});
  const [cooldown, startCooldown] = useCountdown();

  const reset = () => {
    setPassword("");
    setPhone("");
    setCode("");
    setSent(false);
    setUseRecovery(false);
    setCodes(null);
    setErrors({});
    onClose();
  };

  const send = useSettingsMutation({
    mutationFn: () =>
      settingsApi.sendPhoneCode({
        password,
        purpose: mode === "on" ? "enroll" : "current",
        channel,
        ...(mode === "on" ? { phone: phone.replace(/[\s-]/g, "") } : {}),
      }),
    success: t("verificationCodeRequested"),
    onSuccess: () => {
      setSent(true);
      startCooldown(RESEND_SECONDS);
    },
  });

  const verify = useSettingsMutation({
    mutationFn: async () => {
      const result = await settingsApi.verifyPhoneCode({
        password,
        ...(useRecovery ? { recovery_code: code.trim() } : { code }),
      });
      if (mode === "off") await settingsApi.disablePhoneFactor(password);
      return result;
    },
    invalidate: ["security"],
    onSuccess: (result) => {
      void refreshUser().then(setAuthenticated);
      if (mode === "off") {
        showToast(t("secPhoneOff"), { tone: "success" });
        reset();
      } else {
        setCodes(result ?? []);
      }
    },
  });
  const busy = send.isPending || verify.isPending;
  useBlockBackNavigation(busy || codes !== null);

  const requestCode = () => {
    const next: typeof errors = {};
    if (!password) next.password = t("errPasswordRequired");
    if (mode === "on" && !E164.test(phone.replace(/[\s-]/g, ""))) next.phone = t("tfaPhoneInvalid");
    setErrors(next);
    if (!next.password && !next.phone) send.mutate();
  };

  const submitCode = (value = code) => {
    const ok = useRecovery ? value.trim().length === 20 : /^\d{6}$/.test(value);
    if (!ok) {
      setErrors({ code: useRecovery ? t("errRecoveryCodeRequired") : t("errTwoFactorCodeInvalid") });
      return;
    }
    setErrors({});
    verify.mutate();
  };

  const title = codes ? t("secPhoneOnDone") : mode === "on" ? t("secPhoneOnTitle") : t("secPhoneOffTitle");

  return (
    <AppSheet
      padded
      visible={mode !== null}
      title={title}
      subtitle={codes ? undefined : mode === "on" ? t("secPhoneOnBody") : t("secPhoneOffBody")}
      onClose={busy || codes ? () => undefined : reset}
      footer={
        codes ? (
          <SazButton label={t("twoFactorCodesSaved")} onPress={reset} />
        ) : sent ? (
          <SazButton
            label={mode === "on" ? t("secPhoneVerify") : t("secPhoneOffConfirm")}
            loading={verify.isPending}
            onPress={() => submitCode()}
          />
        ) : (
          <SazButton label={t("secPhoneSend")} loading={send.isPending} onPress={requestCode} />
        )
      }
    >
      <View className="gap-4 pb-4">
        {codes ? (
          <>
            <Text className="font-sans text-[14px] leading-[21px] text-text2">{t("saveRecoveryCodesHint")}</Text>
            <RecoveryCodes codes={codes} />
          </>
        ) : !sent ? (
          <>
            <PasswordField
              label={t("password")}
              placeholder={t("twoFactorPasswordFor")}
              value={password}
              onChangeText={setPassword}
              error={errors.password}
            />
            {mode === "on" ? (
              <View className="gap-1.5">
                <LabeledField
                  label={t("secPhoneNumber")}
                  value={phone}
                  onChangeText={setPhone}
                  keyboardType="phone-pad"
                  textContentType="telephoneNumber"
                  autoComplete="tel"
                  ltr
                  placeholder="+964 750 123 4567"
                  error={errors.phone}
                />
                {!errors.phone ? (
                  <Text className="font-sans text-[12.5px] text-muted">{t("secPhoneNumberHelp")}</Text>
                ) : null}
              </View>
            ) : null}
            {channels.length > 1 ? (
              <View className="gap-2">
                <Text className="font-sans-medium text-[13.5px] text-text2">{t("secPhoneChannel")}</Text>
                <View className="flex-row gap-2.5">
                  {channels.map((c) => {
                    const active = channel === c;
                    const Icon = c === "whatsapp" ? MessageCircle : MessageSquareText;
                    return (
                      <AnimatedPressable
                        key={c}
                        onPress={() => setChannel(c)}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: active }}
                        className={cn(
                          "min-h-[52px] flex-1 flex-row items-center justify-center gap-2 rounded-field border",
                          active ? "border-brand bg-brand-soft" : "border-border bg-surface",
                        )}
                      >
                        <Icon size={18} strokeWidth={1.8} color={active ? colors.brand : colors.text2} />
                        <Text className={cn("font-sans-semibold text-[14px]", active ? "text-brand-dark" : "text-text2")}>
                          {c === "whatsapp" ? t("secPhoneWhatsapp") : t("secPhoneSms")}
                        </Text>
                      </AnimatedPressable>
                    );
                  })}
                </View>
              </View>
            ) : null}
          </>
        ) : (
          <>
            <Text className="font-sans text-[14px] leading-[21px] text-text2">
              {useRecovery ? t("recoveryCodeHint") : t("tfaCodeSent")}
            </Text>
            {useRecovery ? (
              <LabeledField
                label={t("savedRecoveryCode")}
                value={code}
                onChangeText={setCode}
                autoCapitalize="none"
                autoCorrect={false}
                ltr
                error={errors.code}
              />
            ) : (
              <AuthCodeInput value={code} length={6} onChange={setCode} onComplete={submitCode} error={errors.code} />
            )}
            <View className="flex-row flex-wrap items-center justify-between gap-2">
              {!useRecovery ? (
                <SazButton
                  compact
                  variant="ghost"
                  label={cooldown > 0 ? t("resendCodeCooldown", { seconds: cooldown }) : t("secPhoneResend")}
                  disabled={cooldown > 0 || busy}
                  onPress={() => send.mutate()}
                />
              ) : (
                <View />
              )}
              {mode === "off" ? (
                <SazButton
                  compact
                  variant="ghost"
                  label={useRecovery ? t("twoFactorUseCode") : t("twoFactorUseRecovery")}
                  disabled={busy}
                  onPress={() => {
                    setUseRecovery((v) => !v);
                    setCode("");
                    setErrors({});
                  }}
                />
              ) : null}
            </View>
          </>
        )}
      </View>
    </AppSheet>
  );
}
