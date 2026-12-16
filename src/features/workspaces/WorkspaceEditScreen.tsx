import { zodResolver } from "@hookform/resolvers/zod";
import { useThemeColors } from "@/features/settings/theme";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Building2,
  ChevronDown,
  Clock,
  Coins,
  Globe,
  Link2,
  LogOut,
  Phone,
  Trash2,
  Users,
} from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { z } from "zod";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { LabeledField } from "@/components/ui/LabeledField";
import {
  OptionPickerModal,
  type PickerOption,
} from "@/components/ui/OptionPickerModal";
import { SazButton } from "@/components/ui/SazButton";
import { SkeletonWorkspaceEditForm } from "@/components/ui/Skeleton";
import { useBlockBackNavigation } from "@/core/navigation/useBlockBackNavigation";
import { confirmNative } from "@/core/ui/confirm";
import { rtlFlipStyle, rtlInputStyle } from "@/core/ui/rtlScroll";
import { cn } from "@/core/utils/cn";
import { authApi } from "@/data/api/authApi";
import { formatApiError } from "@/data/api/httpClient";
import { workspaceApi } from "@/data/api/workspaceApi";
import {
  WORKSPACE_COUNTRIES,
  findCountryByValue,
  getLocalizedCountryName,
} from "@/data/models/workspaceCountries";
import { findLanguage } from "@/l10n/languages";
import { useSessionStore } from "@/state/sessionStore";
import { showToast } from "@/state/toastStore";

const editSchema = z.object({
  name: z.string().trim().min(2, "errWorkspaceRequired"),
  website_url: z
    .string()
    .trim()
    .optional()
    .refine((val) => !val || /^https?:\/\/.+\..+/.test(val), "errWebsiteInvalid"),
  phone_number: z.string().trim().optional(),
  business_description: z.string().trim().max(1000).optional(),
});

type EditValues = z.infer<typeof editSchema>;
type PickerKind =
  | "industry"
  | "company_size"
  | "country"
  | "timezone"
  | "currency"
  | null;

function SelectField({
  label,
  value,
  placeholder,
  required,
  icon,
  disabled,
  onPress,
}: {
  label: string;
  value?: string;
  placeholder?: string;
  required?: boolean;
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
        className="h-12 flex-row items-center gap-2.5 rounded-field border border-border bg-surface px-3.5"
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
    </View>
  );
}

export function WorkspaceEditScreen() {
  const colors = useThemeColors();
  const { t, i18n } = useTranslation();
  const isRtl = findLanguage(i18n.language).rtl;
  const queryClient = useQueryClient();
  const user = useSessionStore((s) => s.user);
  const setAuthenticated = useSessionStore((s) => s.setAuthenticated);

  const settingsQuery = useQuery({
    queryKey: ["company-settings", user?.workspace_id ?? 0],
    queryFn: workspaceApi.getCompanySettings,
    staleTime: 5 * 60_000,
  });

  const [industry, setIndustry] = useState("");
  const [companySize, setCompanySize] = useState("");
  const [countryEn, setCountryEn] = useState("");
  const [timezone, setTimezone] = useState("UTC");
  const [currency, setCurrency] = useState("USD");
  const [picker, setPicker] = useState<PickerKind>(null);
  const [hydratedId, setHydratedId] = useState<number | null>(null);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<EditValues>({
    resolver: zodResolver(editSchema),
    defaultValues: {
      name: user?.workspace_name ?? "",
      website_url: "",
      phone_number: "",
      business_description: "",
    },
  });

  useEffect(() => {
    setHydratedId(null);
  }, [user?.workspace_id]);

  useEffect(() => {
    if (settingsQuery.error) {
      showToast(formatApiError(settingsQuery.error, t), { tone: "error" });
    }
  }, [settingsQuery.error, t]);

  useEffect(() => {
    const team = settingsQuery.data?.team;
    if (!team || hydratedId === team.id) return;
    reset({
      name: team.name,
      website_url: team.website_url ?? "",
      phone_number: team.phone_number ?? "",
      business_description: team.business_description ?? "",
    });
    setIndustry(team.industry ?? "");
    setCompanySize(team.company_size ?? "");
    setCountryEn(team.country || "United Arab Emirates");
    setTimezone(team.timezone || "UTC");
    setCurrency(team.currency || "USD");
    setHydratedId(team.id);
  }, [hydratedId, reset, settingsQuery.data]);

  const saveMutation = useMutation({
    mutationFn: async (values: EditValues) => {
      const saved = await workspaceApi.updateCompanySettings({
        name: values.name,
        website_url: values.website_url || "",
        phone_number: values.phone_number || "",
        industry,
        company_size: companySize,
        country: countryEn,
        timezone,
        currency,
        business_description: values.business_description || "",
      });
      const refreshed = await authApi.refreshUser();
      return { saved, refreshed };
    },
    onSuccess: ({ saved, refreshed }) => {
      setAuthenticated(refreshed);
      queryClient.setQueryData(
        ["company-settings", user?.workspace_id ?? 0],
        saved,
      );
      void queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      void queryClient.invalidateQueries({ queryKey: ["workspace-options"] });
      showToast(t("workspaceSavedNotice"), { tone: "success" });
    },
    onError: (err) => {
      showToast(formatApiError(err, t), { tone: "error" });
    },
  });

  const leaveMutation = useMutation({
    mutationFn: (id: number) => workspaceApi.leaveWorkspace(id),
    onSuccess: (updated) => {
      const wsName = user?.workspace_name ?? "";
      queryClient.clear();
      setAuthenticated(updated);
      showToast(t("ctLeft", { name: wsName }), { tone: "success" });
      router.replace("/(app)/(tabs)/home");
    },
    onError: (err) => {
      showToast(formatApiError(err, t), { tone: "error" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => workspaceApi.deleteWorkspace(id),
    onSuccess: (updated) => {
      const wsName = user?.workspace_name ?? "";
      queryClient.clear();
      setAuthenticated(updated);
      showToast(t("ctDeleted", { name: wsName }), { tone: "success" });
      router.replace("/(app)/(tabs)/home");
    },
    onError: (err) => {
      showToast(formatApiError(err, t), { tone: "error" });
    },
  });

  const busy =
    saveMutation.isPending ||
    leaveMutation.isPending ||
    deleteMutation.isPending;

  useBlockBackNavigation(busy);

  const handleBack = useCallback(() => {
    if (busy) return;
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(app)/(tabs)/settings");
    }
  }, [busy]);

  const confirmAction = useCallback(
    (title: string, message: string, onConfirm: () => void) => {
      void confirmNative({ title, message, confirmLabel: title, cancelLabel: t("close"), destructive: true }).then((ok) => {
        if (ok) onConfirm();
      });
    },
    [t],
  );

  const teamId = settingsQuery.data?.team.id ?? user?.workspace_id;
  const canManage = settingsQuery.data?.can_manage ?? Boolean(user?.can_set_up_workspace);
  const isOwner = user?.workspace_role === "owner";

  const matchedCountry = findCountryByValue(countryEn);
  const countryDisplay = matchedCountry
    ? getLocalizedCountryName(matchedCountry, i18n.language)
    : countryEn;

  const industryOptions = useMemo<PickerOption<string>[]>(
    () =>
      (settingsQuery.data?.industries ?? []).map((item) => ({
        value: item,
        label: item,
      })),
    [settingsQuery.data?.industries],
  );

  const sizeOptions = useMemo<PickerOption<string>[]>(
    () =>
      (settingsQuery.data?.company_sizes ?? []).map((item) => ({
        value: item,
        label: item,
      })),
    [settingsQuery.data?.company_sizes],
  );

  const countryOptions = useMemo<PickerOption<string>[]>(
    () =>
      WORKSPACE_COUNTRIES.map((c) => ({
        value: c.en,
        label: getLocalizedCountryName(c, i18n.language),
        subtitle: c.en,
      })),
    [i18n.language],
  );

  const timezoneOptions = useMemo<PickerOption<string>[]>(
    () =>
      (settingsQuery.data?.timezones ?? []).map((tz) => ({
        value: tz,
        label: tz,
      })),
    [settingsQuery.data?.timezones],
  );

  const currencyOptions = useMemo<PickerOption<string>[]>(
    () =>
      (settingsQuery.data?.currencies ?? []).map((c) => ({
        value: c,
        label: c,
      })),
    [settingsQuery.data?.currencies],
  );

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-page">
      <View className="mx-auto w-full max-w-[640px] flex-row items-center gap-3 px-5 pt-2 pb-3">
        <GlassSurface variant="card" radius={20}>
          <AnimatedPressable
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel={t("back")}
            className="h-10 w-10 items-center justify-center"
          >
            {isRtl ? (
              <ArrowRight size={18} strokeWidth={1.75} color={colors.ink} />
            ) : (
              <ArrowLeft size={18} strokeWidth={1.75} color={colors.ink} />
            )}
          </AnimatedPressable>
        </GlassSurface>
        <Text
          accessibilityRole="header"
          className="flex-1 font-sans-bold text-[20px] text-ink"
        >
          {t("editWorkspace")}
        </Text>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName="mx-auto w-full max-w-[640px] gap-4 px-5 pt-1 pb-12"
        keyboardShouldPersistTaps="handled"
      >
        {settingsQuery.isPending && !settingsQuery.data ? (
          <SkeletonWorkspaceEditForm />
        ) : null}

        {settingsQuery.data ? (
          <>
            <GlassSurface variant="card" className="p-4 gap-3.5">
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
                    editable={canManage && !busy}
                    icon={<Building2 size={18} strokeWidth={1.75} color={colors.muted} />}
                    error={
                      errors.name?.message ? t(errors.name.message) : undefined
                    }
                  />
                )}
              />

              <SelectField
                label={t("workspaceIndustry")}
                value={industry}
                placeholder={t("workspaceIndustryHint")}
                disabled={!canManage || busy}
                onPress={() => setPicker("industry")}
                icon={<Briefcase size={18} strokeWidth={1.75} color={colors.muted} />}
              />

              <SelectField
                label={t("workspaceCompanySize")}
                value={companySize}
                placeholder={t("workspaceCompanySizeHint")}
                disabled={!canManage || busy}
                onPress={() => setPicker("company_size")}
                icon={<Users size={18} strokeWidth={1.75} color={colors.muted} />}
              />

              <Controller
                control={control}
                name="website_url"
                render={({ field: { value, onChange, onBlur } }) => (
                  <LabeledField
                    label={t("workspaceWebsite")}
                    value={value ?? ""}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    placeholder="https://example.com"
                    keyboardType="url"
                    autoCapitalize="none"
                    autoCorrect={false}
                    ltr
                    editable={canManage && !busy}
                    icon={<Link2 size={18} strokeWidth={1.75} color={colors.muted} />}
                    error={
                      errors.website_url?.message
                        ? t(errors.website_url.message)
                        : undefined
                    }
                  />
                )}
              />

              <Controller
                control={control}
                name="phone_number"
                render={({ field: { value, onChange, onBlur } }) => (
                  <LabeledField
                    label={t("workspacePhone")}
                    value={value ?? ""}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    placeholder="+964 750 000 0000"
                    keyboardType="phone-pad"
                    ltr
                    editable={canManage && !busy}
                    icon={<Phone size={18} strokeWidth={1.75} color={colors.muted} />}
                  />
                )}
              />
            </GlassSurface>

            <GlassSurface variant="card" className="p-4 gap-3.5">
              <SelectField
                label={t("workspaceCountry")}
                value={countryDisplay}
                placeholder={t("workspaceCountryHint")}
                disabled={!canManage || busy}
                onPress={() => setPicker("country")}
                icon={<Globe size={18} strokeWidth={1.75} color={colors.muted} />}
              />

              <SelectField
                label={t("workspaceTimezone")}
                required
                value={timezone}
                disabled={!canManage || busy}
                onPress={() => setPicker("timezone")}
                icon={<Clock size={18} strokeWidth={1.75} color={colors.muted} />}
              />

              <SelectField
                label={t("homeCurrency")}
                value={currency}
                disabled={!canManage || busy}
                onPress={() => setPicker("currency")}
                icon={<Coins size={18} strokeWidth={1.75} color={colors.muted} />}
              />

              <Controller
                control={control}
                name="business_description"
                render={({ field: { value, onChange, onBlur } }) => (
                  <View className="gap-1.5">
                    <Text className="font-sans-medium text-[13.5px] text-ink">
                      {t("workspaceDescription")}
                    </Text>
                    <TextInput
                      value={value ?? ""}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      multiline
                      numberOfLines={4}
                      editable={canManage && !busy}
                      placeholder={t("workspaceDescriptionHint")}
                      placeholderTextColor={colors.placeholder}
                      textAlignVertical="top"
                      style={rtlInputStyle(isRtl)}
                      className="min-h-[96px] rounded-field border border-border bg-surface p-3.5 font-sans text-[15px] text-ink"
                    />
                  </View>
                )}
              />
            </GlassSurface>

            {canManage ? (
              <SazButton
                pill
                label={t("saveWorkspaceChanges")}
                loading={saveMutation.isPending}
                disabled={busy}
                onPress={() => {
                  void handleSubmit((values) => saveMutation.mutate(values))();
                }}
              />
            ) : null}

            {teamId != null ? (
              <GlassSurface variant="card" className="p-4 gap-2.5">
                {!isOwner ? (
                  <SazButton
                    variant="outline"
                    label={t("leaveWorkspace")}
                    loading={leaveMutation.isPending}
                    disabled={busy}
                    onPress={() =>
                      confirmAction(
                        t("leaveWorkspace"),
                        t("leaveWorkspaceConfirm"),
                        () => leaveMutation.mutate(teamId),
                      )
                    }
                    icon={
                      <View style={rtlFlipStyle(isRtl)}>
                        <LogOut size={17} strokeWidth={1.75} color={colors.danger} />
                      </View>
                    }
                  />
                ) : null}

                {isOwner ? (
                  <SazButton
                    variant="outline"
                    label={t("deleteWorkspace")}
                    loading={deleteMutation.isPending}
                    disabled={busy}
                    onPress={() =>
                      confirmAction(
                        t("deleteWorkspace"),
                        t("deleteWorkspaceConfirm"),
                        () => deleteMutation.mutate(teamId),
                      )
                    }
                    icon={<Trash2 size={17} strokeWidth={1.75} color={colors.danger} />}
                  />
                ) : null}
              </GlassSurface>
            ) : null}
          </>
        ) : null}
      </ScrollView>

      <OptionPickerModal
        visible={picker === "industry"}
        title={t("workspaceIndustry")}
        options={industryOptions}
        selectedValue={industry}
        onSelect={(opt) => {
          setIndustry(opt.value);
          setPicker(null);
        }}
        onClose={() => setPicker(null)}
      />

      <OptionPickerModal
        visible={picker === "company_size"}
        title={t("workspaceCompanySize")}
        options={sizeOptions}
        selectedValue={companySize}
        onSelect={(opt) => {
          setCompanySize(opt.value);
          setPicker(null);
        }}
        onClose={() => setPicker(null)}
      />

      <OptionPickerModal
        visible={picker === "country"}
        title={t("workspaceCountry")}
        options={countryOptions}
        selectedValue={countryEn}
        searchable
        searchPlaceholder={t("searchCountryHint")}
        onSelect={(opt) => {
          setCountryEn(opt.value);
          const picked = WORKSPACE_COUNTRIES.find((c) => c.en === opt.value);
          if (picked && settingsQuery.data?.timezones.includes(picked.timezone)) {
            setTimezone(picked.timezone);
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
    </SafeAreaView>
  );
}
