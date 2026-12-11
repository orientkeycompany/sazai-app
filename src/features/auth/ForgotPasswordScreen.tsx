import { zodResolver } from "@hookform/resolvers/zod";
import { useThemeColors } from "@/features/settings/theme";
import { router } from "expo-router";
import { Mail } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { AuthCodeInput } from "@/components/ui/AuthCodeInput";
import { LabeledField, type TextInputHandle } from "@/components/ui/LabeledField";
import { PasswordField } from "@/components/ui/PasswordField";
import { SazButton } from "@/components/ui/SazButton";
import { useBlockBackNavigation } from "@/core/navigation/useBlockBackNavigation";
import { formatApiError } from "@/data/api/authApi";
import { AuthError } from "@/data/models/auth";
import { AuthLayout, type AuthHeroIcon } from "@/features/auth/AuthLayout";
import { AuthTextLink, SwitchAuthLink } from "@/features/auth/AuthPieces";
import {
  forgotEmailSchema,
  resetPasswordSchema,
  type ForgotEmailValues,
  type ResetPasswordValues,
} from "@/features/auth/authSchemas";
import {
  useResetPasswordMutation,
  useSendPasswordResetMutation,
  useVerifyResetCodeMutation,
} from "@/features/auth/useAuthMutations";
import { showToast } from "@/state/toastStore";

type Step = 1 | 2 | 3;

export function ForgotPasswordScreen() {
  const colors = useThemeColors();
  const { t } = useTranslation();
  const confirmRef = useRef<TextInputHandle>(null);

  const [step, setStep] = useState<Step>(1);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | undefined>();
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [resendSeconds, setResendSeconds] = useState(0);

  const sendMutation = useSendPasswordResetMutation();
  const verifyMutation = useVerifyResetCodeMutation();
  const resetMutation = useResetPasswordMutation();

  const emailForm = useForm<ForgotEmailValues>({
    resolver: zodResolver(forgotEmailSchema),
    defaultValues: { email: "" },
  });

  const passwordForm = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = setInterval(() => {
      setResendSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendSeconds]);

  const sendCode = useCallback(
    (targetEmail: string, isResend = false) => {
      sendMutation.mutate(targetEmail, {
        onSuccess: () => {
          setEmail(targetEmail.trim());
          setCode("");
          setCodeError(undefined);
          setResendSeconds(60);
          setStep(2);
          if (isResend) {
            showToast(t("forgotResent"), { tone: "success" });
          }
        },
        onError: (err) => {
          showToast(formatApiError(err, t), { tone: "error" });
        },
      });
    },
    [sendMutation, t],
  );

  const handleVerifyCode = useCallback(
    (submittedCode?: string) => {
      const value = (submittedCode ?? code).trim();
      if (!/^\d{8}$/.test(value)) {
        setCodeError(t("errCodeInvalid"));
        return;
      }
      setCodeError(undefined);
      verifyMutation.mutate(
        { email, code: value },
        {
          onSuccess: (token) => {
            setResetToken(token);
            setCode("");
            setStep(3);
          },
          onError: (err) => {
            showToast(formatApiError(err, t), { tone: "error" });
          },
        },
      );
    },
    [code, email, t, verifyMutation],
  );

  const handleResetPassword = useCallback(
    (values: ResetPasswordValues) => {
      if (!resetToken) return;
      resetMutation.mutate(
        { email, resetToken, password: values.password },
        {
          onSuccess: () => {
            showToast(t("passwordResetComplete"), { tone: "success" });
            router.replace("/(auth)/login");
          },
          onError: (error) => {
            showToast(formatApiError(error, t), { tone: "error" });
            if (error instanceof AuthError && error.code === "invalidCode") {
              setResetToken(null);
              passwordForm.reset();
              setStep(2);
            }
          },
        },
      );
    },
    [email, passwordForm, resetMutation, resetToken, t],
  );

  const busy =
    sendMutation.isPending ||
    verifyMutation.isPending ||
    resetMutation.isPending;

  const handleBack = useCallback(() => {
    if (busy || step === 3) return;
    if (step === 2) {
      setStep(1);
      setCode("");
      setCodeError(undefined);
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(auth)/login");
    }
  }, [busy, step]);

  useBlockBackNavigation(
    step > 1 || busy,
    step === 2 && !busy ? handleBack : undefined,
  );

  const stepMeta: Record<
    Step,
    { title: string; subtitle: string; cta: string; icon: AuthHeroIcon }
  > = {
    1: {
      title: t("forgotTitle"),
      subtitle: t("requestPasswordResetHint"),
      cta: t("requestPasswordResetCode"),
      icon: "mail",
    },
    2: {
      title: t("forgotCheckTitle"),
      subtitle: t("passwordResetCodeHint"),
      cta: t("next"),
      icon: "shield",
    },
    3: {
      title: t("newPassword"),
      subtitle: t("chooseNewPasswordHint"),
      cta: t("resetAccountPassword"),
      icon: "lock",
    },
  };

  const meta = stepMeta[step];

  return (
    <AuthLayout
      title={meta.title}
      subtitle={meta.subtitle}
      heroIcon={meta.icon}
      step={step}
      totalSteps={3}
      headerTitle={t("forgotTitle")}
      showBack={step !== 3}
      onBack={handleBack}
      primaryAction={
        <SazButton
          pill
          label={meta.cta}
          loading={busy}
          onPress={() => {
            if (step === 1) {
              void emailForm.handleSubmit((v) => sendCode(v.email))();
            } else if (step === 2) {
              handleVerifyCode();
            } else {
              void passwordForm.handleSubmit(handleResetPassword)();
            }
          }}
        />
      }
      footer={
        step === 1 ? (
          <SwitchAuthLink
            prompt={t("rememberedPassword")}
            action={t("signIn")}
            onPress={() => router.replace("/(auth)/login")}
          />
        ) : undefined
      }
    >
      {step === 1 ? (
        <Controller
          control={emailForm.control}
          name="email"
          render={({ field: { value, onChange, onBlur } }) => (
            <LabeledField
              label={t("email")}
              required
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              placeholder={t("emailHint")}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              returnKeyType="send"
              ltr
              onSubmitEditing={() => void emailForm.handleSubmit((v) => sendCode(v.email))()}
              icon={<Mail size={18} strokeWidth={1.75} color={colors.muted} />}
              error={
                emailForm.formState.errors.email?.message
                  ? t(emailForm.formState.errors.email.message)
                  : undefined
              }
            />
          )}
        />
      ) : null}

      {step === 2 ? (
        <View className="gap-5">
          <Text
            numberOfLines={1}
            style={{ writingDirection: "ltr" }}
            className="text-center font-sans-semibold text-[15px] text-ink"
          >
            {email}
          </Text>

          <AuthCodeInput
            value={code}
            length={8}
            onChange={(val) => {
              setCode(val);
              if (codeError) setCodeError(undefined);
            }}
            error={codeError}
            onComplete={handleVerifyCode}
          />

          <View className="flex-row flex-wrap items-center justify-center gap-1">
            <Text className="font-sans text-[14px] text-muted">
              {t("didntGetCode")}
            </Text>
            <AuthTextLink
              label={
                resendSeconds > 0
                  ? t("resendCodeCooldown", { seconds: resendSeconds })
                  : t("forgotResend")
              }
              disabled={busy || resendSeconds > 0}
              onPress={() => sendCode(email, true)}
            />
          </View>
        </View>
      ) : null}

      {step === 3 ? (
        <>
          <Controller
            control={passwordForm.control}
            name="password"
            render={({ field: { value, onChange, onBlur } }) => (
              <PasswordField
                label={t("newPassword")}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                placeholder={t("passwordCreateHint")}
                autoComplete="new-password"
                returnKeyType="next"
                onSubmitEditing={() => confirmRef.current?.focus()}
                error={
                  passwordForm.formState.errors.password?.message
                    ? t(passwordForm.formState.errors.password.message)
                    : undefined
                }
              />
            )}
          />

          <Controller
            control={passwordForm.control}
            name="confirmPassword"
            render={({ field: { value, onChange, onBlur } }) => (
              <PasswordField
                ref={confirmRef}
                label={t("confirmPassword")}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                placeholder={t("passwordRepeatHint")}
                autoComplete="new-password"
                returnKeyType="done"
                onSubmitEditing={() => void passwordForm.handleSubmit(handleResetPassword)()}
                error={
                  passwordForm.formState.errors.confirmPassword?.message
                    ? t(passwordForm.formState.errors.confirmPassword.message)
                    : undefined
                }
              />
            )}
          />
        </>
      ) : null}

    </AuthLayout>
  );
}
