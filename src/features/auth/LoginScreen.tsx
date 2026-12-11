import { zodResolver } from "@hookform/resolvers/zod";
import { useThemeColors } from "@/features/settings/theme";
import { router } from "expo-router";
import { Mail } from "lucide-react-native";
import { useCallback, useRef } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { LabeledField, type TextInputHandle } from "@/components/ui/LabeledField";
import { PasswordField } from "@/components/ui/PasswordField";
import { SazButton } from "@/components/ui/SazButton";
import { formatApiError } from "@/data/api/authApi";
import { NetworkError, TwoFactorRequiredError } from "@/data/models/auth";
import { AuthLayout } from "@/features/auth/AuthLayout";
import { AuthTextLink, SwitchAuthLink, TermsNote } from "@/features/auth/AuthPieces";
import { SocialButtons } from "@/features/auth/SocialButtons";
import { loginSchema, type LoginValues } from "@/features/auth/authSchemas";
import { useLoginMutation } from "@/features/auth/useAuthMutations";
import { useSessionStore } from "@/state/sessionStore";
import { showToast } from "@/state/toastStore";

export function LoginScreen() {
  const colors = useThemeColors();
  const { t } = useTranslation();
  const passwordRef = useRef<TextInputHandle>(null);
  const restoreError = useSessionStore((s) => s.restoreError);
  const bootstrap = useSessionStore((s) => s.bootstrap);
  const loginMutation = useLoginMutation();

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = useCallback(
    (values: LoginValues) => {
      loginMutation.mutate(values, {
        onError: (err) => {
          if (err instanceof TwoFactorRequiredError) {
            setValue("password", "");
            router.push("/(auth)/two-factor");
            return;
          }
          showToast(formatApiError(err, t), { tone: "error" });
        },
      });
    },
    [loginMutation, setValue, t],
  );

  return (
    <AuthLayout
      title={t("loginTitle")}
      subtitle={t("loginSubtitle")}
      heroIcon="brand"
      showBack={false}
      primaryAction={
        <SazButton
          pill
          label={t("signIn")}
          loading={loginMutation.isPending}
          onPress={handleSubmit(onSubmit)}
        />
      }
      socialSection={
        <SocialButtons
          disabled={loginMutation.isPending}
          onError={(err) => showToast(formatApiError(err, t), { tone: "error" })}
        />
      }
      footer={
        <>
          <SwitchAuthLink
            prompt={t("noAccount")}
            action={t("createAccount")}
            onPress={() => router.push("/(auth)/register")}
          />
          <TermsNote template={t("termsSignIn")} />
        </>
      }
    >
      {restoreError && !(restoreError instanceof NetworkError) ? (
        <View className="gap-1">
          <AuthTextLink
            label={t("retry")}
            onPress={() => void bootstrap()}
            className="self-start"
          />
        </View>
      ) : null}

      <Controller
        control={control}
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
            textContentType="emailAddress"
            returnKeyType="next"
            ltr
            onSubmitEditing={() => passwordRef.current?.focus()}
            icon={<Mail size={18} strokeWidth={1.75} color={colors.muted} />}
            error={errors.email?.message ? t(errors.email.message) : undefined}
          />
        )}
      />

      <Controller
        control={control}
        name="password"
        render={({ field: { value, onChange, onBlur } }) => (
          <PasswordField
            ref={passwordRef}
            label={t("password")}
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            placeholder={t("passwordHint")}
            autoComplete="password"
            textContentType="password"
            returnKeyType="done"
            onSubmitEditing={() => void handleSubmit(onSubmit)()}
            trailingLabel={
              <AuthTextLink
                compact
                label={t("forgotPassword")}
                onPress={() => router.push("/(auth)/forgot-password")}
              />
            }
            error={
              errors.password?.message ? t(errors.password.message) : undefined
            }
          />
        )}
      />

    </AuthLayout>
  );
}
