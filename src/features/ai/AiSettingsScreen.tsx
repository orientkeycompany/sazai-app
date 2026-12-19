import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Trash2 } from "lucide-react-native";
import { Switch, Text, View } from "react-native";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";

import { PlanGate } from "@/components/app/PlanGate";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { LabeledField } from "@/components/ui/LabeledField";
import { PickerField } from "@/components/ui/PickerField";
import { SazButton } from "@/components/ui/SazButton";
import { SkeletonWorkspaceEditForm } from "@/components/ui/Skeleton";
import { aiApi, type AiSettingsInput } from "@/data/api/aiApi";
import { settingsApi } from "@/data/api/settingsApi";
import { MAX_REPLY_WINDOWS, WEEK_DAYS, type AiSettings, type DayHours, type ReplyWindow, type WeekDay } from "@/data/models/ai";
import { useWorkspaceMutation, useWorkspaceQuery } from "@/data/query/workspaceQuery";
import { languageOptions, lengthOptions, toneOptions } from "@/features/ai/aiOptions";
import { usePlanLocked, useSettingsQuery } from "@/features/settings/hooks";
import { useThemeColors } from "@/features/settings/theme";
import { ErrorState, SectionLabel, SettingsPage, ToggleRow } from "@/features/settings/ui";

/** Half-hour slots, the granularity the web editor offers. */
const SLOTS = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`).map((v) => ({
  value: v,
  label: v,
}));

const toInput = (s: AiSettings): AiSettingsInput => ({
  system_prompt: s.system_prompt,
  faq_context: s.faq_context,
  website_url: s.website_url,
  timezone: s.timezone,
  ai_tone: s.ai_tone,
  ai_response_length: s.ai_response_length,
  ai_language_preference: s.ai_language_preference,
  business_hours: s.business_hours,
  ai_schedule: s.ai_schedule,
});

const newWindow = (day: WeekDay): ReplyWindow => ({ day, start: "08:00", end: "17:00" });

/** Slot list that also keeps a stored time the half-hour grid lacks (e.g. set on the web). */
const slotsWith = (...times: string[]) => {
  const extra = times.filter((v) => !SLOTS.some((s) => s.value === v)).map((v) => ({ value: v, label: v }));
  return extra.length ? [...SLOTS, ...extra].sort((a, b) => a.value.localeCompare(b.value)) : SLOTS;
};

function ReplyHours({ windows, disabled, onChange }: { windows: ReplyWindow[] | null; disabled: boolean; onChange: (next: ReplyWindow[] | null) => void }) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  // Remembers the windows while the switch is off so toggling back restores them.
  const [draft, setDraft] = useState<ReplyWindow[]>(windows ?? [newWindow("monday")]);
  const patch = (index: number, change: Partial<ReplyWindow>) => windows && onChange(windows.map((w, i) => (i === index ? { ...w, ...change } : w)));

  return (
    <>
      <GlassSurface variant="card">
        <ToggleRow
          title={t("aiReplyLimit")}
          subtitle={windows ? t("aiReplyLimitOn") : t("aiReplyLimitOff")}
          value={windows !== null}
          disabled={disabled}
          onChange={(limit) => {
            if (!limit && windows) setDraft(windows);
            onChange(limit ? draft : null);
          }}
        />
      </GlassSurface>
      {windows ? (
        <GlassSurface variant="card">
          {WEEK_DAYS.map((day, d) => {
            const rows = windows.map((w, i) => ({ w, i })).filter((r) => r.w.day === day);
            return (
              <View key={day} className={d ? "gap-3 border-t border-border p-4" : "gap-3 p-4"}>
                <View className="flex-row items-center justify-between">
                  <Text className="font-sans-semibold text-[15px] text-ink">{t(`day_${day}`)}</Text>
                  {disabled ? null : (
                    <AnimatedPressable
                      onPress={() => onChange([...windows, newWindow(day)])}
                      disabled={windows.length >= MAX_REPLY_WINDOWS}
                      accessibilityRole="button"
                      accessibilityLabel={`${t("aiAddWindow")} · ${t(`day_${day}`)}`}
                      className="size-11 items-center justify-center rounded-field border border-border"
                    >
                      <Plus size={18} color={colors.brand} />
                    </AnimatedPressable>
                  )}
                </View>
                {rows.length === 0 ? <Text className="font-sans text-[13px] text-muted">{t("aiDayOff")}</Text> : null}
                {rows.map(({ w, i }) => (
                  <View key={i} className="gap-1.5">
                    <View className="flex-row items-end gap-3">
                      <View className="flex-1">
                        <PickerField label={t("aiFrom")} value={w.start} options={slotsWith(w.start)} disabled={disabled} onChange={(start) => patch(i, { start })} />
                      </View>
                      <View className="flex-1">
                        <PickerField label={t("aiTo")} value={w.end} options={slotsWith(w.end)} disabled={disabled} onChange={(end) => patch(i, { end })} />
                      </View>
                      {disabled ? null : (
                        <AnimatedPressable
                          onPress={() => onChange(windows.filter((_, j) => j !== i))}
                          disabled={windows.length === 1}
                          accessibilityRole="button"
                          accessibilityLabel={`${t("aiRemoveWindow")} · ${t(`day_${day}`)}`}
                          className={windows.length === 1 ? "size-12 items-center justify-center opacity-40" : "size-12 items-center justify-center"}
                        >
                          <Trash2 size={18} color={colors.danger} />
                        </AnimatedPressable>
                      )}
                    </View>
                    {w.start === w.end ? (
                      <Text className="font-sans text-[13px] text-danger">{t("aiHoursInvalid")}</Text>
                    ) : w.end < w.start ? (
                      <Text className="font-sans text-[13px] text-muted">{t("aiNextDay")}</Text>
                    ) : null}
                  </View>
                ))}
              </View>
            );
          })}
        </GlassSurface>
      ) : null}
    </>
  );
}

function DayRow({ day, value, disabled, onChange }: { day: WeekDay; value: DayHours; disabled: boolean; onChange: (v: DayHours) => void }) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  return (
    <View className="gap-2 p-4">
      <View className="flex-row items-center justify-between">
        <Text className="font-sans-semibold text-[15px] text-ink">{t(`day_${day}`)}</Text>
        <View className="flex-row items-center gap-2">
          <Text className="font-sans text-[13px] text-muted">{value.closed ? t("aiClosed") : t("aiOpen")}</Text>
          <Switch
            value={!value.closed}
            disabled={disabled}
            onValueChange={(open) => onChange({ ...value, closed: !open })}
            accessibilityLabel={t(`day_${day}`)}
            trackColor={{ false: colors.border, true: colors.brand }}
            thumbColor="#FFFFFF"
          />
        </View>
      </View>
      {value.closed ? null : (
        <View className="flex-row gap-3">
          <View className="flex-1">
            <PickerField label={t("aiOpens")} value={value.open} options={SLOTS} disabled={disabled} onChange={(open) => onChange({ ...value, open })} />
          </View>
          <View className="flex-1">
            <PickerField label={t("aiCloses")} value={value.close} options={SLOTS} disabled={disabled} onChange={(close) => onChange({ ...value, close })} />
          </View>
        </View>
      )}
    </View>
  );
}

function Form({ settings }: { settings: AiSettings }) {
  const { t } = useTranslation();
  const [form, setForm] = useState<AiSettingsInput>(() => toInput(settings));
  const [voice, setVoice] = useState(settings.voice);
  const tz = useSettingsQuery("profileOptions", settingsApi.profileOptions);
  const manage = settings.can_manage;

  const set = <K extends keyof AiSettingsInput>(key: K, value: AiSettingsInput[K]) => setForm((f) => ({ ...f, [key]: value }));
  const tzOptions = useMemo(() => (tz.data?.timezones ?? [form.timezone]).map((z) => ({ value: z, label: z })), [tz.data, form.timezone]);
  const badHours =
    WEEK_DAYS.some((d) => !form.business_hours[d].closed && form.business_hours[d].open === form.business_hours[d].close) ||
    (form.ai_schedule?.some((w) => w.start === w.end) ?? false);
  const site = form.website_url.trim();
  const siteValid = site === "" || /^https?:\/\/\S+\.\S+/i.test(site);

  const save = useWorkspaceMutation({ mutationFn: aiApi.update, invalidate: ["ai-settings", "playground"], success: t("aiSaved") });
  const saveVoice = useWorkspaceMutation({
    mutationFn: (v: { enabled: boolean; voice: string }) => aiApi.updateVoice(v.enabled, v.voice),
    invalidate: ["ai-settings"],
    success: t("aiSaved"),
  });
  const sync = useWorkspaceMutation({ mutationFn: aiApi.syncWebsite, invalidate: ["knowledge"], success: t("aiSyncQueued") });

  return (
    <>
      <SectionLabel text={t("aiPersona")} />
      <LabeledField
        label={t("aiSystemPrompt")}
        value={form.system_prompt}
        onChangeText={(v) => set("system_prompt", v)}
        editable={manage}
        multiline
        maxLength={5000}
        placeholder={t("aiSystemPromptHint")}
        className="min-h-[140px] pt-2"
      />
      <LabeledField
        label={t("aiFaq")}
        value={form.faq_context}
        onChangeText={(v) => set("faq_context", v)}
        editable={manage}
        multiline
        maxLength={20000}
        placeholder={t("aiFaqHint")}
        className="min-h-[140px] pt-2"
      />

      <SectionLabel text={t("aiStyle")} />
      <PickerField label={t("aiTone")} value={form.ai_tone} options={toneOptions(t)} disabled={!manage} onChange={(v) => set("ai_tone", v)} />
      <PickerField label={t("aiLength")} value={form.ai_response_length} options={lengthOptions(t)} disabled={!manage} onChange={(v) => set("ai_response_length", v)} />
      <PickerField
        label={t("aiLanguage")}
        value={form.ai_language_preference}
        options={languageOptions(t)}
        disabled={!manage}
        onChange={(v) => set("ai_language_preference", v)}
      />

      <SectionLabel text={t("aiHours")} />
      <PickerField label={t("timezone")} value={form.timezone} options={tzOptions} searchable disabled={!manage} onChange={(v) => set("timezone", v)} />
      <GlassSurface variant="card">
        {WEEK_DAYS.map((day, i) => (
          <View key={day} className={i ? "border-t border-border" : undefined}>
            <DayRow day={day} value={form.business_hours[day]} disabled={!manage} onChange={(v) => set("business_hours", { ...form.business_hours, [day]: v })} />
          </View>
        ))}
      </GlassSurface>
      {badHours ? <Text className="font-sans text-[13px] text-danger">{t("aiHoursInvalid")}</Text> : null}

      <SectionLabel text={t("aiReplyHours")} />
      <ReplyHours windows={form.ai_schedule} disabled={!manage} onChange={(next) => set("ai_schedule", next)} />

      <SectionLabel text={t("aiWebsite")} />
      <LabeledField
        label={t("aiWebsiteUrl")}
        value={form.website_url}
        onChangeText={(v) => set("website_url", v)}
        editable={manage}
        ltr
        autoCapitalize="none"
        keyboardType="url"
        placeholder="https://"
        error={siteValid ? undefined : t("aiWebsiteInvalid")}
      />
      {manage ? (
        <SazButton variant="outline" label={t("aiSyncWebsite")} loading={sync.isPending} disabled={!site || !siteValid} onPress={() => sync.mutate(site)} />
      ) : null}

      <SectionLabel text={t("aiVoice")} />
      <GlassSurface variant="card">
        <ToggleRow
          title={t("aiVoiceReplies")}
          subtitle={voice.voice_available ? t("aiVoiceRepliesSub") : t("aiVoiceUnavailable")}
          value={voice.enabled}
          disabled={!manage || !voice.voice_available || saveVoice.isPending}
          onChange={(enabled) => {
            setVoice((v) => ({ ...v, enabled }));
            saveVoice.mutate({ enabled, voice: voice.voice }, { onError: () => setVoice((v) => ({ ...v, enabled: !enabled })) });
          }}
        />
      </GlassSurface>
      {voice.enabled && voice.voices.length > 0 ? (
        <PickerField
          label={t("aiVoiceName")}
          value={voice.voice}
          options={voice.voices.map((v) => ({ value: v, label: v }))}
          disabled={!manage || saveVoice.isPending}
          onChange={(name) => {
            setVoice((v) => ({ ...v, voice: name }));
            saveVoice.mutate({ enabled: true, voice: name });
          }}
        />
      ) : null}
      {manage ? (
        <SazButton label={t("save")} loading={save.isPending} disabled={badHours || !siteValid} onPress={() => save.mutate(form)} className="mt-2" />
      ) : null}
    </>
  );
}

export function AiSettingsScreen() {
  const { t } = useTranslation();
  const locked = usePlanLocked();
  const query = useWorkspaceQuery(["ai-settings"], aiApi.settings, { enabled: !locked });
  return (
    <SettingsPage title={t("navAiSettings")} fallback="/(app)/(tabs)/home">
      <PlanGate>
        {query.data ? (
          <Form settings={query.data} />
        ) : query.isError ? (
          <ErrorState onRetry={() => void query.refetch()} />
        ) : (
          <SkeletonWorkspaceEditForm />
        )}
      </PlanGate>
    </SettingsPage>
  );
}
