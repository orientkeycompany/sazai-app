import { zodResolver } from "@hookform/resolvers/zod";
import * as ImagePicker from "expo-image-picker";
import { Check } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Image, Text, View } from "react-native";
import { z } from "zod";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { LabeledField } from "@/components/ui/LabeledField";
import type { PickerOption } from "@/components/ui/OptionPickerModal";
import { PickerField } from "@/components/ui/PickerField";
import { SazButton } from "@/components/ui/SazButton";
import { SkeletonWorkspaceEditForm } from "@/components/ui/Skeleton";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { env } from "@/core/config/env";
import { cn } from "@/core/utils/cn";
import { settingsApi } from "@/data/api/settingsApi";
import type { NotificationPrefs } from "@/data/models/settings";
import {
  ACCENT_COLORS,
  ACCENTS,
  useAppearanceStore,
  type ThemeMode,
} from "@/features/settings/appearanceStore";
import { useSettingsMutation, useSettingsQuery } from "@/features/settings/hooks";
import {
  ListRow,
  QueryBoundary,
  RowGroup,
  SectionLabel,
  SettingsPage,
  ToggleRow,
} from "@/features/settings/ui";
import { useThemeColors } from "@/features/settings/theme";
import { useSessionStore } from "@/state/sessionStore";
import { showToast } from "@/state/toastStore";

/* ---------------- Appearance ---------------- */

const MODES: { value: ThemeMode; label: string; sub: string }[] = [
  { value: "light", label: "themeLight", sub: "themeLightSub" },
  { value: "dark", label: "themeDark", sub: "themeDarkSub" },
  { value: "system", label: "themeSystem", sub: "themeSystemSub" },
];

const ACCENT_LABELS = {
  violet: "accentViolet",
  emerald: "accentEmerald",
  navy: "accentNavy",
  rose: "accentRose",
  amber: "accentAmber",
  cyan: "accentCyan",
} as const;

export function AppearanceScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const mode = useAppearanceStore((s) => s.mode);
  const accent = useAppearanceStore((s) => s.accent);
  const setMode = useAppearanceStore((s) => s.setMode);
  const setAccent = useAppearanceStore((s) => s.setAccent);

  return (
    <SettingsPage title={t("setAppearance")}>
      <Text className="font-sans text-[14px] leading-[21px] text-muted">{t("appearanceSub")}</Text>
      <SectionLabel text={t("themeModeTitle")} />
      <RowGroup>
        {MODES.map((m) => (
          <ListRow
            key={m.value}
            title={t(m.label)}
            subtitle={t(m.sub)}
            onPress={() => setMode(m.value)}
            trailing={mode === m.value ? <Check size={19} strokeWidth={2} color={colors.brand} /> : undefined}
          />
        ))}
      </RowGroup>
      <SectionLabel text={t("accentTitle")} />
      <Text className="font-sans text-[13.5px] leading-[20px] text-muted">{t("accentSub")}</Text>
      <RowGroup>
        {ACCENTS.map((a) => (
          <ListRow
            key={a}
            title={t(ACCENT_LABELS[a])}
            onPress={() => setAccent(a)}
            icon={<View style={{ backgroundColor: ACCENT_COLORS[a] }} className="h-5 w-5 rounded-full" />}
            trailing={accent === a ? <Check size={19} strokeWidth={2} color={colors.brand} /> : undefined}
          />
        ))}
      </RowGroup>
    </SettingsPage>
  );
}

/* ---------------- Profile ---------------- */

const profileSchema = z.object({
  name: z.string().trim().min(2, "errNameRequired"),
  email: z.string().trim().email("errEmailInvalid"),
  job_title: z.string().trim().max(80),
  phone: z
    .string()
    .trim()
    .refine((v) => v === "" || /^[+\d][\d\s\-()]{5,20}$/.test(v), "errPhoneInvalid"),
});
type ProfileForm = z.infer<typeof profileSchema>;

const DATE_FORMATS = ["Y-m-d", "d/m/Y", "m/d/Y", "d.m.Y"] as const;
const WEEK_DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;

function exampleDate(format: string): string {
  const d = new Date(2026, 11, 31);
  const pad = (n: number) => String(n).padStart(2, "0");
  return format
    .replace("Y", String(d.getFullYear()))
    .replace("m", pad(d.getMonth() + 1))
    .replace("d", pad(d.getDate()));
}

function AvatarPicker() {
  const { t } = useTranslation();
  const user = useSessionStore((s) => s.user);
  const setAuthenticated = useSessionStore((s) => s.setAuthenticated);
  const presets = useSettingsQuery("avatarPresets", settingsApi.avatarPresets);

  const pick = useSettingsMutation({
    mutationFn: (path: string | null) =>
      path ? settingsApi.setAvatarPreset(path) : settingsApi.removeAvatar(),
    success: undefined,
    onSuccess: (next, path) => {
      setAuthenticated(next);
      showToast(path ? t("photoUpdated") : t("photoRemoved"), { tone: "success" });
    },
  });

  const upload = useSettingsMutation({
    mutationFn: (file: { uri: string; name: string; type: string }) => settingsApi.uploadAvatar(file),
    success: undefined,
    onSuccess: (next) => {
      setAuthenticated(next);
      showToast(t("photoUpdated"), { tone: "success" });
    },
  });
  const busy = pick.isPending || upload.isPending;

  const choosePhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    const a = res.canceled ? null : res.assets[0];
    if (a) upload.mutate({ uri: a.uri, name: a.fileName ?? "avatar.jpg", type: a.mimeType ?? "image/jpeg" });
  };

  return (
    <GlassSurface variant="card" className="gap-3 p-4">
      <View className="items-center gap-3 pb-1">
        <UserAvatar name={user?.name ?? ""} url={user?.avatar_url} size={88} />
        <View className="flex-row gap-2">
          <SazButton compact label={t("photoUpload")} loading={upload.isPending} disabled={busy} onPress={() => void choosePhoto()} />
          {user?.avatar_url ? (
            <SazButton variant="outline" compact label={t("photoRemove")} loading={pick.isPending} disabled={busy} onPress={() => pick.mutate(null)} />
          ) : null}
        </View>
      </View>
      <Text className="font-sans-semibold text-[15px] text-ink">{t("mobileChooseAvatar")}</Text>
      <View className="flex-row flex-wrap gap-3">
        {(presets.data ?? []).map((preset) => (
          <AnimatedPressable
            key={preset.path}
            onPress={() => pick.mutate(preset.path)}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={preset.label}
            className="h-14 w-14 overflow-hidden rounded-full border border-border bg-field"
          >
            <Image
              source={{ uri: `${env.apiBaseUrl}/${preset.path}` }}
              className="h-full w-full"
              accessibilityIgnoresInvertColors
            />
          </AnimatedPressable>
        ))}
      </View>
    </GlassSurface>
  );
}

function RegionCard() {
  const { t, i18n } = useTranslation();
  const user = useSessionStore((s) => s.user);
  const setAuthenticated = useSessionStore((s) => s.setAuthenticated);
  const options = useSettingsQuery("profileOptions", settingsApi.profileOptions);
  const [timezone, setTimezone] = useState(user?.timezone ?? "UTC");
  const [timeFormat, setTimeFormat] = useState(user?.time_format ?? "12h");
  const [dateFormat, setDateFormat] = useState(user?.date_format ?? "Y-m-d");
  const [firstDay, setFirstDay] = useState(user?.first_day_of_week ?? "monday");

  const save = useSettingsMutation({
    mutationFn: () =>
      settingsApi.updateRegion({
        timezone,
        time_format: timeFormat,
        date_format: dateFormat,
        first_day_of_week: firstDay,
      }),
    success: t("saved"),
    onSuccess: setAuthenticated,
  });

  const tzOptions = useMemo<PickerOption<string>[]>(
    () => (options.data?.timezones ?? [timezone]).map((z) => ({ value: z, label: z })),
    [options.data, timezone],
  );
  const timeOptions: PickerOption<string>[] = [
    { value: "12h", label: t("hour12", { example: "2:30 PM" }) },
    { value: "24h", label: t("hour24", { example: "14:30" }) },
  ];
  const dateOptions = DATE_FORMATS.map((f) => ({ value: f, label: exampleDate(f) }));
  const dayOptions = WEEK_DAYS.map((d, index) => ({
    value: d,
    label: new Date(2024, 0, 1 + index).toLocaleDateString(i18n.language, { weekday: "long" }),
  }));

  return (
    <GlassSurface variant="card" className="gap-3.5 p-4">
      <View className="gap-0.5">
        <Text className="font-sans-semibold text-[15px] text-ink">{t("regionFormats")}</Text>
        <Text className="font-sans text-[13px] leading-[19px] text-muted">{t("regionFormatsSub")}</Text>
      </View>
      <PickerField<string> label={t("timezone")} value={timezone} options={tzOptions} searchable onChange={setTimezone} />
      <PickerField<string> label={t("timeFormat")} value={timeFormat} options={timeOptions} onChange={setTimeFormat} />
      <PickerField<string> label={t("dateFormat")} value={dateFormat} options={dateOptions} onChange={setDateFormat} />
      <PickerField<string> label={t("firstDayOfWeek")} value={firstDay} options={dayOptions} onChange={setFirstDay} />
      <SazButton label={t("saveRegion")} loading={save.isPending} onPress={() => save.mutate()} />
    </GlassSurface>
  );
}

export function ProfileScreen() {
  const { t } = useTranslation();
  const user = useSessionStore((s) => s.user);
  const setAuthenticated = useSessionStore((s) => s.setAuthenticated);

  const form = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user?.name ?? "",
      email: user?.email ?? "",
      job_title: user?.job_title ?? "",
      phone: user?.phone ?? "",
    },
  });

  const save = useSettingsMutation({
    mutationFn: (values: ProfileForm) => settingsApi.updateProfile(values),
    success: t("profileSaved"),
    onSuccess: (next) => setAuthenticated(next),
  });

  const emailChanged = form.watch("email").trim() !== (user?.email ?? "");
  const err = (key?: string) => (key ? t(key) : undefined);

  return (
    <SettingsPage title={t("profileSettings")}>
      <AvatarPicker />
      <GlassSurface variant="card" className="gap-3.5 p-4">
        <View className="gap-0.5">
          <Text className="font-sans-semibold text-[15px] text-ink">{t("profileInfo")}</Text>
          <Text className="font-sans text-[13px] leading-[19px] text-muted">{t("profileInfoSub")}</Text>
        </View>
        <Controller
          control={form.control}
          name="name"
          render={({ field, fieldState }) => (
            <LabeledField label={t("fullName")} placeholder={t("fullNameHint")} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} error={err(fieldState.error?.message)} autoComplete="name" />
          )}
        />
        <Controller
          control={form.control}
          name="job_title"
          render={({ field }) => (
            <LabeledField label={t("jobTitle")} placeholder={t("jobTitleHint")} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} />
          )}
        />
        <Controller
          control={form.control}
          name="phone"
          render={({ field, fieldState }) => (
            <LabeledField label={t("phone")} placeholder={t("phoneHint")} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} error={err(fieldState.error?.message)} keyboardType="phone-pad" ltr />
          )}
        />
        <Controller
          control={form.control}
          name="email"
          render={({ field, fieldState }) => (
            <LabeledField label={t("email")} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} error={err(fieldState.error?.message)} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} ltr />
          )}
        />
        {emailChanged ? (
          <Text className="font-sans text-[13px] text-warning">{t("profileEmailReverify")}</Text>
        ) : null}
        <SazButton label={t("saveProfile")} loading={save.isPending} onPress={form.handleSubmit((v) => save.mutate(v))} />
      </GlassSurface>
      <RegionCard />
    </SettingsPage>
  );
}

/* ---------------- Notification preferences ---------------- */

const EMAIL_KEYS = ["orders", "ai", "automations", "team", "billing"] as const;
const PUSH_KEYS = ["messages", ...EMAIL_KEYS] as const;
const CATEGORY_LABELS: Record<string, [string, string]> = {
  messages: ["npChats", "npChatsSub"],
  orders: ["npOrders", "npOrdersSub"],
  ai: ["npAi", "npAiSub"],
  automations: ["npAutomations", "npAutomationsSub"],
  team: ["npTeam", "npTeamSub"],
  billing: ["npBilling", "npBillingSub"],
};
const TONES = [
  ["classic", "toneClassic"],
  ["bell", "toneBell"],
  ["station", "toneStation"],
  ["marimba", "toneMarimba"],
  ["drop", "toneDrop"],
  ["rise", "toneRise"],
  ["dubai_metro", "toneDubaiMetro"],
  ["soft_chime", "toneSoftChime"],
  ["wood_tap", "toneWoodTap"],
  ["clear_pulse", "toneClearPulse"],
] as const;
const VOLUMES = [25, 50, 75, 100];
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function NotificationForm({ initial }: { initial: NotificationPrefs }) {
  const { t } = useTranslation();
  const [prefs, setPrefs] = useState(initial);
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    setPrefs(initial);
    setDirty(false);
  }, [initial]);

  const update = (patch: Partial<NotificationPrefs>) => {
    setPrefs((p) => ({ ...p, ...patch }));
    setDirty(true);
  };
  const flip = (group: "email" | "push", key: string, value: boolean) =>
    update({ [group]: { ...prefs[group], [key]: value } });

  const save = useSettingsMutation({
    mutationFn: () => settingsApi.saveNotificationPrefs(prefs),
    invalidate: ["notificationPrefs"],
    success: t("npSaved"),
  });
  const test = useSettingsMutation({
    mutationFn: () => settingsApi.sendTestNotification(),
    success: t("npTestDelivered"),
  });

  const toneOptions: PickerOption<string>[] = TONES.map(([value, key]) => ({ value, label: t(key) }));
  const timesValid = TIME_RE.test(prefs.quiet_hours_start) && TIME_RE.test(prefs.quiet_hours_end);

  return (
    <>
      <Text className="font-sans text-[14px] leading-[21px] text-muted">{t("npSub")}</Text>

      <SectionLabel text={t("npDeviceTitle")} />
      <RowGroup>
        {PUSH_KEYS.map((key) => (
          <ToggleRow
            key={key}
            title={t(CATEGORY_LABELS[key][0])}
            subtitle={t(CATEGORY_LABELS[key][1])}
            value={prefs.push[key] === true}
            onChange={(v) => flip("push", key, v)}
          />
        ))}
      </RowGroup>

      <SectionLabel text={t("npEmailTitle")} />
      <Text className="font-sans text-[13px] text-muted">{t("npEmailSub")}</Text>
      <RowGroup>
        {EMAIL_KEYS.map((key) => (
          <ToggleRow
            key={key}
            title={t(CATEGORY_LABELS[key][0])}
            value={prefs.email[key] === true}
            onChange={(v) => flip("email", key, v)}
          />
        ))}
      </RowGroup>

      <SectionLabel text={t("npSoundTitle")} />
      <RowGroup>
        <ToggleRow title={t("npPlay")} subtitle={t("npPlaySub")} value={prefs.sound_enabled} onChange={(v) => update({ sound_enabled: v })} />
      </RowGroup>
      {prefs.sound_enabled ? (
        <GlassSurface variant="card" className="gap-3.5 p-4">
          <View className="gap-1.5">
            <Text className="font-sans-medium text-[13.5px] text-text2">{t("npVolume")}</Text>
            <View className="flex-row gap-2">
              {VOLUMES.map((v) => (
                <AnimatedPressable
                  key={v}
                  onPress={() => update({ sound_volume: v })}
                  accessibilityRole="button"
                  accessibilityState={{ selected: prefs.sound_volume === v }}
                  className={cn(
                    "min-h-[40px] flex-1 items-center justify-center rounded-full border",
                    prefs.sound_volume === v ? "border-brand bg-brand-soft" : "border-border bg-surface",
                  )}
                >
                  <Text style={{ fontVariant: ["tabular-nums"] }} className="font-num-semibold text-[13.5px] text-ink">
                    {v}%
                  </Text>
                </AnimatedPressable>
              ))}
            </View>
          </View>
          <PickerField<string> label={t("npTone")} value={prefs.sound_tone} options={toneOptions} onChange={(v) => update({ sound_tone: v })} />
        </GlassSurface>
      ) : null}

      <SectionLabel text={t("npQuietTitle")} />
      <Text className="font-sans text-[13px] text-muted">{t("npQuietSub")}</Text>
      <RowGroup>
        <ToggleRow title={t("npQuietUse")} subtitle={t("npQuietUseSub")} value={prefs.quiet_hours_enabled} onChange={(v) => update({ quiet_hours_enabled: v })} />
        {prefs.quiet_hours_enabled ? (
          <>
            <ToggleRow title={t("npQuietNoSound")} value={prefs.quiet_hours_mute_sound} onChange={(v) => update({ quiet_hours_mute_sound: v })} />
            <ToggleRow title={t("npQuietNoPush")} value={prefs.quiet_hours_suppress_push} onChange={(v) => update({ quiet_hours_suppress_push: v })} />
          </>
        ) : null}
      </RowGroup>
      {prefs.quiet_hours_enabled ? (
        <GlassSurface variant="card" className="flex-row gap-3 p-4">
          <View className="flex-1">
            <LabeledField label={t("npFrom")} value={prefs.quiet_hours_start} onChangeText={(v) => update({ quiet_hours_start: v })} placeholder="22:00" keyboardType="numbers-and-punctuation" maxLength={5} ltr error={TIME_RE.test(prefs.quiet_hours_start) ? undefined : t("errRequired")} />
          </View>
          <View className="flex-1">
            <LabeledField label={t("npTo")} value={prefs.quiet_hours_end} onChangeText={(v) => update({ quiet_hours_end: v })} placeholder="08:00" keyboardType="numbers-and-punctuation" maxLength={5} ltr error={TIME_RE.test(prefs.quiet_hours_end) ? undefined : t("errRequired")} />
          </View>
        </GlassSurface>
      ) : null}

      <SazButton label={t("save")} loading={save.isPending} disabled={!dirty || !timesValid} onPress={() => save.mutate()} />
      <SazButton variant="outline" label={t("npSendTest")} loading={test.isPending} onPress={() => test.mutate()} />
    </>
  );
}

export function NotificationPrefsScreen() {
  const { t } = useTranslation();
  const query = useSettingsQuery("notificationPrefs", settingsApi.notificationPrefs);
  return (
    <SettingsPage title={t("setNotificationPrefs")}>
      <QueryBoundary query={query} skeleton={<SkeletonWorkspaceEditForm />}>
        {(data) => <NotificationForm initial={data} />}
      </QueryBoundary>
    </SettingsPage>
  );
}
