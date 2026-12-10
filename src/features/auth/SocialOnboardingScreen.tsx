import { zodResolver } from "@hookform/resolvers/zod";
import { Building2, User } from "lucide-react-native";
import { useCallback, useRef } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { LabeledField, type TextInputHandle } from "@/components/ui/LabeledField";
import { SazButton } from "@/components/ui/SazButton";
import { useBlockBackNavigation } from "@/core/navigation/useBlockBackNavigation";
import { formatApiError } from "@/data/api/authApi";
import { AuthLayout } from "@/features/auth/AuthLayout";
import { AuthEmailCard } from "@/features/auth/AuthPieces";
import {
  socialOnboardingSchema,
  type SocialOnboardingValues,
} from "@/features/auth/authSchemas";
import { useFinishSocialRegistrationMutation } from "@/features/auth/useAuthMutations";
import { useSessionStore } from "@/state/sessionStore";
import { showToast } from "@/state/toastStore";

export function SocialOnboardingScreen() {
  const { t } = useTranslation();
  useBlockBackNavigation(true);
  const workspaceRef = useRef<TextInputHandle>(null);
  const registration = useSessionStore((s) => s.socialRegistration);
  const finishMutation = useFinishSocialRegistrationMutation();

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<SocialOnboardingValues>({
    resolver: zodResolver(socialOnboardingSchema),
    defaultValues: {
      name: registration?.name ?? "",
      workspace: "",
    },
  });

  const onSubmit = useCallback(
    (values: SocialOnboardingValues) => {
      if (!registration) return;
      finishMutation.mutate(
        {
          ticket: registration.registration_ticket,
          name: values.name,
          workspace: values.workspace,
        },
        {
          onError: (err) => {
            showToast(formatApiError(err, t), { tone: "error" });
          },
        },
      );
    },
    [finishMutation, registration, t],
  );

  if (!registration) {
    return null;
  }

  return (
    <AuthLayout
      title={t("finishSocialRegistration")}
      subtitle={t("finishSocialRegistrationHint")}
      heroIcon="workspace"
      showBack={!finishMutation.isPending}
      primaryAction={
        <SazButton
          pill
          label={t("createAccount")}
          loading={finishMutation.isPending}
          onPress={handleSubmit(onSubmit)}
        />
      }
    >
      <AuthEmailCard email={registration.email} />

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
            returnKeyType="next"
            onSubmitEditing={() => workspaceRef.current?.focus()}
            icon={<User size={18} strokeWidth={1.75} color="#6B6880" />}
            error={errors.name?.message ? t(errors.name.message) : undefined}
          />
        )}
      />

      <Controller
        control={control}
        name="workspace"
        render={({ field: { value, onChange, onBlur } }) => (
          <LabeledField
            ref={workspaceRef}
            label={t("workspaceName")}
            required
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            placeholder={t("workspaceNameHint")}
            returnKeyType="done"
            onSubmitEditing={() => void handleSubmit(onSubmit)()}
            icon={<Building2 size={18} strokeWidth={1.75} color="#6B6880" />}
            error={
              errors.workspace?.message
                ? t(errors.workspace.message)
                : undefined
            }
          />
        )}
      />

    </AuthLayout>
  );
}
