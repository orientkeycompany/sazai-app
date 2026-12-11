import { zodResolver } from "@hookform/resolvers/zod";
import { useThemeColors } from "@/features/settings/theme";
import { useQuery } from "@tanstack/react-query";
import { router, useFocusEffect } from "expo-router";
import {
  Briefcase,
  Building2,
  ChevronDown,
  Clock,
  Coins,
  Globe,
  Link2,
} from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import { z } from "zod";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { LabeledField, type TextInputHandle } from "@/components/ui/LabeledField";
import {
  OptionPickerModal,
  type PickerOption,
} from "@/components/ui/OptionPickerModal";
import { SazButton } from "@/components/ui/SazButton";
import { useBlockBackNavigation } from "@/core/navigation/useBlockBackNavigation";
import { cn } from "@/core/utils/cn";
import { formatApiError } from "@/data/api/httpClient";
import { workspaceApi } from "@/data/api/workspaceApi";
import {
  WORKSPACE_COUNTRIES,
  findCountryByValue,
  getLocalizedCountryName,
  type WorkspaceCountry,
} from "@/data/models/workspaceCountries";
import { AuthLayout, type AuthHeroIcon } from "@/features/auth/AuthLayout";
import { AuthTextLink } from "@/features/auth/AuthPieces";
import {
  useSaveWorkspaceMutation,
  useSignOutMutation,
} from "@/features/auth/useAuthMutations";
import { useSessionStore } from "@/state/sessionStore";
import { showToast } from "@/state/toastStore";

const step1Schema = z.object({
  name: z.string().trim().min(2, "errWorkspaceRequired"),
  industry: z.string().trim().optional(),
  website_url: z
    .string()
    .trim()
    .optional()
    .refine((val) => {
      if (!val) return true;
      return /^https?:\/\/.+\..+/.test(val);
    }, "errWebsiteInvalid"),
});

type Step1Values = z.infer<typeof step1Schema>;
type Step = 1 | 2 | 3;
type PickerKind = "country" | "timezone" | "currency" | null;

const FALLBACK_CURRENCIES = ["USD", "IQD", "EUR", "GBP"] as const;
const FALLBACK_LANGUAGES = [
  { code: "ckb", label: "کوردی (سۆرانی)" },
  { code: "en", label: "English" },
  { code: "ar", label: "العربية" },
] as const;

interface WorkspaceSetupScreenProps {
  mode?: "setup" | "create";
}

function SelectField({
  label,
  value,
  placeholder,
  required,
  error,
  icon,
  disabled,
  onPress,
}: {
  label: string;
  value?: string;
  placeholder?: string;
  required?: boolean;
  error?: string;
  icon: React.ReactNode;
  disabled?: boolean;
  onPress: () => void;
}) {
  const colors = useThemeColors();
  return (
    <View className="gap-1.5">
      <Text className="font-sans-medium text-[13.5px] text-ink">
        {label}
        {required ? <Text className="text-danger"> *</Text> : null}
      </Text>
      <AnimatedPressable
        onPress={disabled ? undefined : onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        className={cn(
          "h-12 flex-row items-center gap-2.5 rounded-field border bg-surface px-3.5",
          error ? "border-danger" : "border-border",
        )}
      >
        {icon}
        <Text
          numberOfLines={1}
          className={cn(
            "flex-1 font-sans text-[15px]",
            value ? "text-ink" : "text-placeholder",
          )}
        >
          {value || placeholder || ""}
        </Text>
        <ChevronDown size={16} strokeWidth={1.85} color={colors.faint} />
      </AnimatedPressable>
      {error ? (
        <Text className="font-sans text-[12.5px] text-danger">{error}</Text>
      ) : null}
    </View>
  );
}

export function WorkspaceSetupScreen({
  mode = "setup",
}: WorkspaceSetupScreenProps) {
  const colors = useThemeColors();
  const { t, i18n } = useTranslation();
  const user = useSessionStore((s) => s.user);
  const industryRef = useRef<TextInputHandle>(null);
  const websiteRef = useRef<TextInputHandle>(null);

  const isCreate = mode === "create";

  const optionsQuery = useQuery({
    queryKey: ["workspace-options", user?.workspace_id ?? "none"],
    queryFn: workspaceApi.getOptions,
    staleTime: 10 * 60_000,
  });

  const saveMutation = useSaveWorkspaceMutation();
  const resetSaveMutation = saveMutation.reset;
  const signOutMutation = useSignOutMutation();

  const [step, setStep] = useState<Step>(1);
  const [country, setCountry] = useState<WorkspaceCountry | undefined>(() =>
    isCreate ? undefined : findCountryByValue(optionsQuery.data?.business?.country),
  );
  const [countryError, setCountryError] = useState<string | undefined>();
  const [timezone, setTimezone] = useState<string>(
    user?.timezone ?? "Asia/Baghdad",
  );
  const [currency, setCurrency] = useState<string>(
    user?.workspace_currency ?? "USD",
  );
  const [aiLanguage, setAiLanguage] = useState<string>(() => {
    const code = i18n.language;
    return code === "ckb" || code === "ar" ? code : "en";
  });
  const [picker, setPicker] = useState<PickerKind>(null);
  const [hydratedDefaults, setHydratedDefaults] = useState(false);

  const {
    control,
    handleSubmit,
    reset,
    getValues,
    formState: { errors },
  } = useForm<Step1Values>({
    resolver: zodResolver(step1Schema),
    defaultValues: {
      name: isCreate ? "" : (user?.workspace_name ?? ""),
      industry: "",
      website_url: "",
    },
  });

  useFocusEffect(
    useCallback(() => {
      if (!isCreate) return;
      setStep(1);
      setCountry(undefined);
      setCountryError(undefined);
      reset({ name: "", industry: "", website_url: "" });
      resetSaveMutation();
    }, [isCreate, reset, resetSaveMutation]),
  );

  useEffect(() => {
    if (hydratedDefaults || !optionsQuery.data) return;
    const biz = optionsQuery.data.business;
    if (!isCreate && biz) {
      reset({
        name: biz.name || user?.workspace_name || "",
        industry: biz.industry ?? "",
        website_url: biz.website_url ?? "",
      });
      const matched = findCountryByValue(biz.country);
      if (matched) setCountry(matched);
      if (biz.timezone) setTimezone(biz.timezone);
      if (biz.currency) setCurrency(biz.currency);
      if (
        biz.ai_language_preference &&
        biz.ai_language_preference !== "auto"
      ) {
        setAiLanguage(biz.ai_language_preference);
      }
    } else if (isCreate && biz?.currency) {
      setCurrency(biz.currency);
    }
    setHydratedDefaults(true);
  }, [hydratedDefaults, isCreate, optionsQuery.data, reset, user?.workspace_name]);

  const busy = saveMutation.isPending || signOutMutation.isPending;

  const handleBack = useCallback(() => {
    if (busy) return;
    if (step > 1) {
      setStep((prev) => (prev === 3 ? 2 : 1));
      return;
    }
    if (isCreate) {
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace("/(app)/(tabs)/home");
      }
    }
  }, [busy, isCreate, step]);

  useBlockBackNavigation(
    !isCreate || step > 1 || busy,
    step > 1 && !busy ? handleBack : undefined,
  );

  const languages = useMemo(() => {
    const raw = optionsQuery.data?.languages ?? [...FALLBACK_LANGUAGES];
    const filtered = raw.filter(
      (l) => l.code === "ckb" || l.code === "en" || l.code === "ar",
    );
    return filtered.length > 0 ? filtered : [...FALLBACK_LANGUAGES];
  }, [optionsQuery.data?.languages]);

  const currencies = optionsQuery.data?.currencies ?? [...FALLBACK_CURRENCIES];
  const timezones = optionsQuery.data?.timezones ?? [
    "Asia/Baghdad",
    "UTC",
    "Asia/Dubai",
    "Europe/London",
    "America/New_York",
  ];

  const submitAll = useCallback(() => {
    const values = getValues();
    const shouldCreate = isCreate || user?.workspace_id == null;
    saveMutation.mutate(
      {
        create: shouldCreate,
        currentWorkspaceId: user?.workspace_id,
        input: {
          name: values.name,
          industry: values.industry || "",
          website_url: values.website_url || "",
          country: country?.en ?? null,
          timezone: timezone || "Asia/Baghdad",
          ai_language_preference: aiLanguage,
          currency: currency || "USD",
        },
      },
      {
        onSuccess: () => {
          showToast(t("workspaceSavedNotice"), { tone: "success" });
          router.replace("/(app)/(tabs)/home");
        },
        onError: (err) => {
          showToast(formatApiError(err, t), { tone: "error" });
        },
      },
    );
  }, [
    aiLanguage,
    country?.en,
    currency,
    getValues,
    isCreate,
    saveMutation,
    timezone,
    user?.workspace_id,
  ]);

  const handleNext = useCallback(() => {
    if (busy) return;
    if (step === 1) {
      void handleSubmit(() => setStep(2))();
      return;
    }
    if (step === 2) {
      if (!country) {
        setCountryError(t("errCountryRequired"));
        return;
      }
      setCountryError(undefined);
      setStep(3);
      return;
    }
    submitAll();
  }, [busy, country, handleSubmit, step, submitAll, t]);

  const stepMeta: Record<
    Step,
    { title: string; subtitle: string; icon: AuthHeroIcon }
  > = {
    1: {
      title: isCreate ? t("createWorkspaceTitle") : t("setupWorkspaceTitle"),
      subtitle: t("wsStepBusinessHint"),
      icon: "workspace",
    },
    2: {
      title: t("wsStepRegionTitle"),
      subtitle: t("wsStepRegionHint"),
      icon: "workspace",
    },
    3: {
      title: t("wsStepAiTitle"),
      subtitle: t("wsStepAiHint"),
      icon: "workspace",
    },
  };

  const countryOptions = useMemo<PickerOption<string>[]>(
    () =>
      WORKSPACE_COUNTRIES.map((c) => ({
        value: c.code,
        label: getLocalizedCountryName(c, i18n.language),
        subtitle: c.code !== i18n.language ? c.en : undefined,
      })),
    [i18n.language],
  );

  const timezoneOptions = useMemo<PickerOption<string>[]>(
    () => timezones.map((tz) => ({ value: tz, label: tz })),
    [timezones],
  );

  const currencyOptions = useMemo<PickerOption<string>[]>(
    () => currencies.map((c) => ({ value: c, label: c })),
    [currencies],
  );

  const meta = stepMeta[step];

  return (
    <AuthLayout
      title={meta.title}
      subtitle={meta.subtitle}
      heroIcon={meta.icon}
      step={step}
      totalSteps={3}
      headerTitle={isCreate ? t("createWorkspaceTitle") : t("setupWorkspaceTitle")}
      showBack={isCreate || step > 1}
      onBack={handleBack}
      primaryAction={
        <SazButton
          pill
          label={
            step < 3
              ? t("next")
              : isCreate
                ? t("createWorkspaceCta")
                : t("setupWorkspaceCta")
          }
          loading={saveMutation.isPending}
          disabled={signOutMutation.isPending}
          onPress={handleNext}
        />
      }
      footer={
        !isCreate && !busy ? (
          <AuthTextLink
            label={t("signOut")}
            disabled={busy}
            onPress={() => signOutMutation.mutate()}
          />
        ) : undefined
      }
    >
      {step === 1 ? (
        <>
          <Controller
            control={control}
            name="name"
            render={({ field: { value, onChange, onBlur } }) => (
              <LabeledField
                label={t("workspaceName")}
                required
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                placeholder={t("workspaceNameHint")}
                returnKeyType="next"
                onSubmitEditing={() => industryRef.current?.focus()}
                icon={<Building2 size={18} strokeWidth={1.75} color={colors.muted} />}
                error={
                  errors.name?.message ? t(errors.name.message) : undefined
                }
              />
            )}
          />

          <Controller
            control={control}
            name="industry"
            render={({ field: { value, onChange, onBlur } }) => (
              <LabeledField
                ref={industryRef}
                label={t("workspaceIndustry")}
                value={value ?? ""}
                onChangeText={onChange}
                onBlur={onBlur}
                placeholder={t("workspaceIndustryHint")}
                returnKeyType="next"
                onSubmitEditing={() => websiteRef.current?.focus()}
                icon={<Briefcase size={18} strokeWidth={1.75} color={colors.muted} />}
              />
            )}
          />

          <Controller
            control={control}
            name="website_url"
            render={({ field: { value, onChange, onBlur } }) => (
              <LabeledField
                ref={websiteRef}
                label={t("workspaceWebsite")}
                value={value ?? ""}
                onChangeText={onChange}
                onBlur={onBlur}
                placeholder="https://example.com"
                keyboardType="url"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="done"
                ltr
                onSubmitEditing={handleNext}
                icon={<Link2 size={18} strokeWidth={1.75} color={colors.muted} />}
                error={
                  errors.website_url?.message
                    ? t(errors.website_url.message)
                    : undefined
                }
              />
            )}
          />
        </>
      ) : null}

      {step === 2 ? (
        <>
          <SelectField
            label={t("workspaceCountry")}
            required
            value={
              country ? getLocalizedCountryName(country, i18n.language) : undefined
            }
            placeholder={t("workspaceCountryHint")}
            error={countryError}
            disabled={busy}
            onPress={() => setPicker("country")}
            icon={<Globe size={18} strokeWidth={1.75} color={colors.muted} />}
          />

          <SelectField
            label={t("workspaceTimezone")}
            required
            value={timezone}
            disabled={busy}
            onPress={() => setPicker("timezone")}
            icon={<Clock size={18} strokeWidth={1.75} color={colors.muted} />}
          />
        </>
      ) : null}

      {step === 3 ? (
        <>
          <View className="gap-2">
            <Text className="font-sans-medium text-[13.5px] text-ink">
              {t("workspaceAiLanguage")}
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {languages.map((lang) => {
                const selected = aiLanguage === lang.code;
                return (
                  <AnimatedPressable
                    key={lang.code}
                    onPress={() => setAiLanguage(lang.code)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    className={cn(
                      "rounded-full border px-3.5 py-2",
                      selected
                        ? "border-brand bg-brand-soft"
                        : "border-border bg-surface",
                    )}
                  >
                    <Text
                      className={cn(
                        "font-sans-medium text-[13.5px]",
                        selected ? "text-brand-dark" : "text-text2",
                      )}
                    >
                      {lang.label}
                    </Text>
                  </AnimatedPressable>
                );
              })}
            </View>
          </View>

          <SelectField
            label={t("homeCurrency")}
            required
            value={currency}
            disabled={busy}
            onPress={() => setPicker("currency")}
            icon={<Coins size={18} strokeWidth={1.75} color={colors.muted} />}
          />
        </>
      ) : null}

      <OptionPickerModal
        visible={picker === "country"}
        title={t("workspaceCountry")}
        options={countryOptions}
        selectedValue={country?.code ?? null}
        searchable
        searchPlaceholder={t("searchCountryHint")}
        onSelect={(opt) => {
          const picked = WORKSPACE_COUNTRIES.find((c) => c.code === opt.value);
          if (picked) {
            setCountry(picked);
            setCountryError(undefined);
            if (timezones.includes(picked.timezone)) {
              setTimezone(picked.timezone);
            }
          }
          setPicker(null);
        }}
        onClose={() => setPicker(null)}
      />

      <OptionPickerModal
        visible={picker === "timezone"}
        title={t("workspaceTimezone")}
        options={timezoneOptions}
        selectedValue={timezone}
        searchable
        onSelect={(opt) => {
          setTimezone(opt.value);
          setPicker(null);
        }}
        onClose={() => setPicker(null)}
      />

      <OptionPickerModal
        visible={picker === "currency"}
        title={t("homeCurrency")}
        options={currencyOptions}
        selectedValue={currency}
        onSelect={(opt) => {
          setCurrency(opt.value);
          setPicker(null);
        }}
        onClose={() => setPicker(null)}
      />
    </AuthLayout>
  );
}
