import { zodResolver } from "@hookform/resolvers/zod";
import { useThemeColors } from "@/features/settings/theme";
import { router } from "expo-router";
import { Mail, User } from "lucide-react-native";
import { useCallback, useRef } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { LabeledField, type TextInputHandle } from "@/components/ui/LabeledField";
import { PasswordField } from "@/components/ui/PasswordField";
import { SazButton } from "@/components/ui/SazButton";
import { formatApiError } from "@/data/api/authApi";
import { AuthLayout } from "@/features/auth/AuthLayout";
import { SwitchAuthLink, TermsNote } from "@/features/auth/AuthPieces";
import { SocialButtons } from "@/features/auth/SocialButtons";
import {
  registerSchema,
  type RegisterValues,
} from "@/features/auth/authSchemas";
import { useRegisterMutation } from "@/features/auth/useAuthMutations";
import { showToast } from "@/state/toastStore";

export function RegisterScreen() {
  const colors = useThemeColors();
  const { t } = useTranslation();
  const emailRef = useRef<TextInputHandle>(null);
  const passwordRef = useRef<TextInputHandle>(null);
  const confirmRef = useRef<TextInputHandle>(null);
  const registerMutation = useRegisterMutation();

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  const onSubmit = useCallback(
    (values: RegisterValues) => {
      registerMutation.mutate(
        {
          name: values.name,
          email: values.email,
          password: values.password,
        },
        {
          onError: (err) => {
            showToast(formatApiError(err, t), { tone: "error" });
          },
        },
      );
    },
    [registerMutation, t],
  );

  return (
    <AuthLayout
      title={t("registerTitle")}
      subtitle={t("registerSubtitle")}
      heroIcon="register"
      primaryAction={
        <SazButton
          pill
          label={t("createAccount")}
          loading={registerMutation.isPending}
          onPress={handleSubmit(onSubmit)}
        />
      }
      socialSection={
        <SocialButtons
          disabled={registerMutation.isPending}
          onError={(err) => showToast(formatApiError(err, t), { tone: "error" })}
        />
      }
      footer={
        <>
          <SwitchAuthLink
            prompt={t("haveAccount")}
            action={t("signIn")}
            onPress={() => router.back()}
          />
          <TermsNote template={t("termsRegister")} />
        </>
      }
    >
      <Controller
        control={control}
        name="name"
        render={({ field: { value, onChange, onBlur } }) => (
          <LabeledField
            label={t("fullName")}
            required
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            placeholder={t("fullNameHint")}
            autoComplete="name"
            textContentType="name"
            returnKeyType="next"
            onSubmitEditing={() => emailRef.current?.focus()}
            icon={<User size={18} strokeWidth={1.75} color={colors.muted} />}
            error={errors.name?.message ? t(errors.name.message) : undefined}
          />
        )}
      />

      <Controller
        control={control}
        name="email"
        render={({ field: { value, onChange, onBlur } }) => (
          <LabeledField
            ref={emailRef}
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
            placeholder={t("passwordCreateHint")}
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="next"
            onSubmitEditing={() => confirmRef.current?.focus()}
            error={
              errors.password?.message ? t(errors.password.message) : undefined
            }
          />
        )}
      />

      <Controller
        control={control}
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
            textContentType="newPassword"
            returnKeyType="done"
            onSubmitEditing={() => void handleSubmit(onSubmit)()}
            error={
              errors.confirmPassword?.message
                ? t(errors.confirmPassword.message)
                : undefined
            }
          />
        )}
      />

    </AuthLayout>
  );
}
