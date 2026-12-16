import * as Clipboard from "expo-clipboard";
import * as ImagePicker from "expo-image-picker";
import { Plus, Trash2 } from "lucide-react-native";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, Text, View } from "react-native";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { AppSheet } from "@/components/ui/AppSheet";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { InfoBanner } from "@/components/ui/InfoBanner";
import { LabeledField } from "@/components/ui/LabeledField";
import { PasswordField } from "@/components/ui/PasswordField";
import { PickerField } from "@/components/ui/PickerField";
import { SazButton } from "@/components/ui/SazButton";
import { SkeletonWorkspaceEditForm } from "@/components/ui/Skeleton";
import { confirmNative } from "@/core/ui/confirm";
import { channelsApi, type EmailInput, type WebChatInput, type WhatsAppInput } from "@/data/api/channelsApi";
import type { UploadFile } from "@/data/api/inboxApi";
import {
  WEBCHAT_MODES,
  WEBCHAT_THEMES,
  type Channel,
  type ChannelType,
  type MenuItem,
  type TestResult,
  type WebChatSettings,
} from "@/data/models/channels";
import { useWorkspaceMutation, useWorkspaceQuery } from "@/data/query/workspaceQuery";
import { channelLabel } from "@/features/inbox/channels";
import { useThemeColors } from "@/features/settings/theme";
import { ErrorState, SectionLabel, ToggleRow } from "@/features/settings/ui";
import { showToast } from "@/state/toastStore";

const INVALIDATE = ["channels", "channel-webchat", "channel-email"];
const showResult = (r: TestResult, t: (key: string) => string) => {
  const text = r.message.trim() || t(r.success ? "chTestOk" : "chTestFailed");
  showToast(text, { tone: r.success ? "success" : "error" });
};

interface SheetProps {
  visible: boolean;
  onClose: () => void;
}

/** Test, AI prompt override, Messenger menu and disconnect for one connected channel. */
export function ManageChannelSheet({ channel, onClose }: { channel: Channel | null; onClose: () => void }) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const [prompt, setPrompt] = useState("");
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [composerOff, setComposerOff] = useState(false);
  const type = (channel?.channel_type ?? "web_chat") as ChannelType;
  const testable = type === "whatsapp" || type === "instagram" || type === "messenger";

  useEffect(() => {
    if (!channel) return;
    setPrompt(channel.system_prompt);
    setMenu(channel.persistent_menu);
    setComposerOff(channel.composer_input_disabled);
  }, [channel]);

  const test = useWorkspaceMutation({
    mutationFn: () => channelsApi.test(type as "whatsapp" | "instagram" | "messenger", channel?.id ?? ""),
    onSuccess: (r) => showResult(r, t),
  });
  const savePrompt = useWorkspaceMutation({
    mutationFn: () => channelsApi.promptOverride(channel?.id ?? "", prompt),
    invalidate: INVALIDATE,
    success: t("chSaved"),
  });
  const saveMenu = useWorkspaceMutation({
    mutationFn: () => channelsApi.messengerMenu(menu, composerOff),
    invalidate: INVALIDATE,
    success: t("chSaved"),
  });
  const disconnect = useWorkspaceMutation({
    mutationFn: () => channelsApi.disconnect(type, channel?.id ?? ""),
    invalidate: INVALIDATE,
    success: t("chDisconnected"),
    onSuccess: onClose,
  });
  const askDisconnect = async () => {
    const ok = await confirmNative({
      title: t("chDisconnectTitle", { name: channel?.name ?? "" }),
      message: t("chDisconnectBody"),
      confirmLabel: t("chDisconnect"),
      destructive: true,
    });
    if (ok) disconnect.mutate();
  };
  const menuValid = menu.length > 0 && menu.every((m) => m.title.trim() && (m.type === "postback" || /^https?:\/\/\S+/i.test(m.url.trim())));
  const setItem = (i: number, item: MenuItem) => setMenu((m) => m.map((x, j) => (j === i ? item : x)));

  return (
    <AppSheet padded visible={channel !== null} title={channel?.name ?? ""} subtitle={channelLabel(type === "web_chat" ? "webchat" : type, t)} onClose={onClose}>
      <ScrollView contentContainerClassName="gap-4 pb-6" keyboardShouldPersistTaps="handled">
        {testable ? <SazButton variant="outline" label={t("chTest")} loading={test.isPending} onPress={() => test.mutate()} /> : null}

        <SectionLabel text={t("chPromptOverride")} />
        <LabeledField
          label={t("chPromptOverrideLabel")}
          value={prompt}
          onChangeText={setPrompt}
          multiline
          maxLength={2000}
          placeholder={t("chPromptOverrideHint")}
          className="min-h-[96px] pt-2"
        />
        <SazButton variant="outline" label={t("save")} loading={savePrompt.isPending} onPress={() => savePrompt.mutate()} />

        {type === "messenger" ? (
          <>
            <SectionLabel text={t("chMenu")} />
            {menu.map((item, i) => (
              <GlassSurface key={i} variant="card" className="gap-3 p-3.5">
                <View className="flex-row items-end gap-2">
                  <View className="flex-1">
                    <LabeledField label={t("chMenuTitle")} value={item.title} maxLength={30} onChangeText={(title) => setItem(i, { ...item, title })} />
                  </View>
                  <AnimatedPressable
                    onPress={() => setMenu((m) => m.filter((_, j) => j !== i))}
                    accessibilityRole="button"
                    accessibilityLabel={t("delete")}
                    className="h-12 w-10 items-center justify-center"
                  >
                    <Trash2 size={17} color={colors.danger} />
                  </AnimatedPressable>
                </View>
                <PickerField
                  label={t("chMenuType")}
                  value={item.type}
                  options={[
                    { value: "postback" as const, label: t("chMenuPostback") },
                    { value: "web_url" as const, label: t("chMenuLink") },
                  ]}
                  onChange={(v) => setItem(i, { ...item, type: v })}
                />
                {item.type === "web_url" ? (
                  <LabeledField label={t("chMenuUrl")} value={item.url} ltr autoCapitalize="none" keyboardType="url" onChangeText={(url) => setItem(i, { ...item, url })} />
                ) : null}
              </GlassSurface>
            ))}
            {menu.length < 5 ? (
              <SazButton
                variant="ghost"
                compact
                label={t("chMenuAdd")}
                icon={<Plus size={16} color={colors.brand} />}
                onPress={() => setMenu((m) => [...m, { title: "", type: "postback", payload: "", url: "" }])}
              />
            ) : null}
            <GlassSurface variant="card">
              <ToggleRow title={t("chComposerOff")} subtitle={t("chComposerOffSub")} value={composerOff} onChange={setComposerOff} />
            </GlassSurface>
            <SazButton variant="outline" label={t("chMenuSave")} loading={saveMenu.isPending} disabled={!menuValid} onPress={() => saveMenu.mutate()} />
          </>
        ) : null}

        <SazButton variant="ghost" label={t("chDisconnect")} loading={disconnect.isPending} className="mt-2" onPress={() => void askDisconnect()} />
      </ScrollView>
    </AppSheet>
  );
}

const EMPTY_WA: WhatsAppInput = { name: "", phone_number_id: "", waba_id: "", access_token: "", app_secret: "", verify_token: "" };

/** Manual WhatsApp Cloud API connection, or a credential update for a connected number. */
export function WhatsAppSheet({ visible, onClose, existing }: SheetProps & { existing: Channel | null }) {
  const { t } = useTranslation();
  const [form, setForm] = useState(EMPTY_WA);
  useEffect(() => {
    if (visible) setForm({ ...EMPTY_WA, name: existing?.name ?? "" });
  }, [visible, existing]);
  const set = (key: keyof WhatsAppInput) => (value: string) => setForm((f) => ({ ...f, [key]: value }));
  const save = useWorkspaceMutation({
    mutationFn: async () => {
      if (existing) {
        const { phone_number_id: _skip, ...rest } = form;
        await channelsApi.updateWhatsApp(existing.id, rest);
        return null;
      }
      return (await channelsApi.connectWhatsApp(form)).warning;
    },
    invalidate: INVALIDATE,
    onSuccess: (warning) => {
      if (warning) {
        showToast(warning, { tone: "warning" });
      } else {
        showToast(existing ? t("chSaved") : t("chConnected", { name: "WhatsApp" }), { tone: "success" });
      }
      onClose();
    },
  });
  const valid = existing !== null || (form.phone_number_id.trim() !== "" && form.access_token.trim() !== "");

  return (
    <AppSheet
      padded
      visible={visible}
      title={existing ? t("chWhatsAppEdit") : t("chWhatsAppManual")}
      onClose={save.isPending ? () => undefined : onClose}
      footer={<SazButton label={existing ? t("save") : t("chConnect")} loading={save.isPending} disabled={!valid} onPress={() => save.mutate()} />}
    >
      <ScrollView contentContainerClassName="gap-4 pb-4" keyboardShouldPersistTaps="handled">
        <LabeledField label={t("chDisplayName")} value={form.name} onChangeText={set("name")} placeholder="WhatsApp Business" maxLength={255} />
        {existing ? null : <LabeledField label={t("chPhoneNumberId")} value={form.phone_number_id} ltr keyboardType="number-pad" onChangeText={set("phone_number_id")} />}
        <LabeledField label={t("chWabaId")} value={form.waba_id} ltr keyboardType="number-pad" onChangeText={set("waba_id")} />
        <PasswordField label={t("chAccessToken")} value={form.access_token} placeholder={existing ? t("stoKeepCurrent") : undefined} onChangeText={set("access_token")} />
        <PasswordField label={t("chAppSecret")} value={form.app_secret} placeholder={existing ? t("stoKeepCurrent") : undefined} onChangeText={set("app_secret")} />
        <LabeledField label={t("chVerifyToken")} value={form.verify_token} ltr autoCapitalize="none" placeholder={t("chVerifyTokenHint")} onChangeText={set("verify_token")} />
      </ScrollView>
    </AppSheet>
  );
}

const TELEGRAM_TOKEN = /^\d{5,15}:[A-Za-z0-9_-]{30,60}$/;

export function TelegramSheet({ visible, onClose }: SheetProps) {
  const { t } = useTranslation();
  const [token, setToken] = useState("");
  const connect = useWorkspaceMutation({
    mutationFn: () => channelsApi.connectTelegram(token),
    invalidate: INVALIDATE,
    success: t("chConnected", { name: "Telegram" }),
    onSuccess: () => {
      setToken("");
      onClose();
    },
  });
  return (
    <AppSheet
      padded
      visible={visible}
      title={t("chTelegramTitle")}
      size="compact"
      onClose={connect.isPending ? () => undefined : onClose}
      footer={<SazButton label={t("chConnect")} loading={connect.isPending} disabled={!TELEGRAM_TOKEN.test(token.trim())} onPress={() => connect.mutate()} />}
    >
      <View className="gap-4 pb-4">
        <Text className="font-sans text-[14px] leading-[21px] text-text2">{t("chTelegramHelp")}</Text>
        <PasswordField label={t("chBotToken")} value={token} onChangeText={setToken} />
      </View>
    </AppSheet>
  );
}

const DEFAULT_WEBCHAT: WebChatInput = {
  display_name: "",
  primary_color: "#006BFF",
  sender_name: "",
  welcome_message: "",
  widget_mode: "support",
  widget_theme: "light",
  popup_message: "",
  popup_delay: 0,
  popup_enabled: true,
  sound_enabled: true,
  collect_customer_data: false,
};

const webChatInput = (s: WebChatSettings, name: string): WebChatInput => ({
  display_name: name,
  primary_color: s.primary_color,
  sender_name: s.sender_name,
  welcome_message: s.welcome_message,
  widget_mode: s.widget_mode,
  widget_theme: s.widget_theme,
  popup_message: s.popup_message,
  popup_delay: s.popup_delay,
  popup_enabled: s.popup_enabled,
  sound_enabled: s.sound_enabled,
  collect_customer_data: s.collect_customer_data,
  secondary_color: s.secondary_color,
  primary_language: s.primary_language,
  bot_avatar: s.bot_avatar,
  channels_enabled: s.channels_enabled,
});

export function WebChatSheet({ visible, onClose }: SheetProps) {
  const { t } = useTranslation();
  const query = useWorkspaceQuery(["channel-webchat"], channelsApi.webChat, { enabled: visible });
  const [form, setForm] = useState(DEFAULT_WEBCHAT);
  const [logo, setLogo] = useState<UploadFile | null>(null);
  const data = query.data;

  useEffect(() => {
    if (!visible || !data) return;
    setForm(data.settings ? webChatInput(data.settings, data.channel?.name ?? "") : DEFAULT_WEBCHAT);
    setLogo(null);
  }, [visible, data]);

  const set = <K extends keyof WebChatInput>(key: K, value: WebChatInput[K]) => setForm((f) => ({ ...f, [key]: value }));
  const save = useWorkspaceMutation({
    mutationFn: () => channelsApi.saveWebChat({ ...form, logo: logo ?? undefined }),
    invalidate: INVALIDATE,
    success: t("chSaved"),
  });
  const pickLogo = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8 });
    const a = res.canceled ? null : res.assets[0];
    if (a) setLogo({ uri: a.uri, name: a.fileName ?? "logo.jpg", type: a.mimeType ?? "image/jpeg" });
  };
  const manage = data?.can_manage ?? false;
  const colorValid = /^#[0-9a-f]{6}$/i.test(form.primary_color.trim());
  const snippet = data?.embed_snippet ?? null;

  return (
    <AppSheet
      padded
      visible={visible}
      title={t("chWebchat")}
      onClose={save.isPending ? () => undefined : onClose}
      footer={manage ? <SazButton label={data?.channel ? t("save") : t("chConnect")} loading={save.isPending} disabled={!colorValid} onPress={() => save.mutate()} /> : undefined}
    >
      {data ? (
        <ScrollView contentContainerClassName="gap-4 pb-4" keyboardShouldPersistTaps="handled">
          {snippet ? (
            <GlassSurface variant="card" className="gap-2 p-3.5">
              <Text className="font-sans-medium text-[13.5px] text-text2">{t("chEmbedCode")}</Text>
              <Text selectable numberOfLines={4} className="font-sans text-[12px] text-muted">
                {snippet}
              </Text>
              <SazButton
                variant="outline"
                compact
                label={t("chCopyCode")}
                onPress={() => void Clipboard.setStringAsync(snippet).then(() => showToast(t("chCopied"), { tone: "success" }))}
              />
            </GlassSurface>
          ) : null}
          <LabeledField label={t("chDisplayName")} value={form.display_name} editable={manage} maxLength={255} onChangeText={(v) => set("display_name", v)} />
          <LabeledField label={t("chSenderName")} value={form.sender_name} editable={manage} maxLength={255} onChangeText={(v) => set("sender_name", v)} />
          <LabeledField
            label={t("chWelcome")}
            value={form.welcome_message}
            editable={manage}
            multiline
            maxLength={1000}
            className="min-h-[80px] pt-2"
            onChangeText={(v) => set("welcome_message", v)}
          />
          <LabeledField
            label={t("chColor")}
            value={form.primary_color}
            editable={manage}
            ltr
            autoCapitalize="none"
            maxLength={7}
            error={colorValid ? undefined : t("chColorInvalid")}
            icon={<View style={{ backgroundColor: colorValid ? form.primary_color : "transparent" }} className="h-5 w-5 rounded-full border border-border" />}
            onChangeText={(v) => set("primary_color", v)}
          />
          <PickerField
            label={t("chTheme")}
            value={form.widget_theme}
            options={WEBCHAT_THEMES.map((v) => ({ value: v, label: t(`chTheme_${v}`) }))}
            disabled={!manage}
            onChange={(v) => set("widget_theme", v)}
          />
          <PickerField
            label={t("chMode")}
            value={form.widget_mode}
            options={WEBCHAT_MODES.map((v) => ({ value: v, label: t(`chMode_${v}`) }))}
            disabled={!manage}
            onChange={(v) => set("widget_mode", v)}
          />
          {manage ? <SazButton variant="outline" compact label={logo ? logo.name : t("chPickLogo")} onPress={() => void pickLogo()} /> : null}
          <GlassSurface variant="card">
            <ToggleRow title={t("chPopup")} value={form.popup_enabled} disabled={!manage} onChange={(v) => set("popup_enabled", v)} />
            <View className="border-t border-border">
              <ToggleRow title={t("chSound")} value={form.sound_enabled} disabled={!manage} onChange={(v) => set("sound_enabled", v)} />
            </View>
            <View className="border-t border-border">
              <ToggleRow
                title={t("chCollectData")}
                subtitle={t("chCollectDataSub")}
                value={form.collect_customer_data}
                disabled={!manage}
                onChange={(v) => set("collect_customer_data", v)}
              />
            </View>
          </GlassSurface>
          {form.popup_enabled ? (
            <LabeledField label={t("chPopupMessage")} value={form.popup_message} editable={manage} maxLength={1000} onChangeText={(v) => set("popup_message", v)} />
          ) : null}
        </ScrollView>
      ) : query.isError ? (
        <ErrorState onRetry={() => void query.refetch()} />
      ) : (
        <SkeletonWorkspaceEditForm />
      )}
    </AppSheet>
  );
}

const EMPTY_EMAIL: EmailInput = { host: "", port: 587, username: "", password: "", from_address: "", from_name: "", reply_to_address: "" };
const HOST = /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/i;
const EMAIL = /^\S+@\S+\.\S+$/;

export function EmailSheet({ visible, onClose }: SheetProps) {
  const { t } = useTranslation();
  const query = useWorkspaceQuery(["channel-email"], channelsApi.email, { enabled: visible });
  const [form, setForm] = useState(EMPTY_EMAIL);
  const data = query.data;
  const existing = data?.settings ?? null;

  useEffect(() => {
    if (!visible || !data) return;
    const s = data.settings;
    setForm(
      s
        ? { host: s.host, port: s.port || 587, username: "", password: "", from_address: s.from_address, from_name: s.from_name, reply_to_address: s.reply_to_address }
        : EMPTY_EMAIL,
    );
  }, [visible, data]);

  const set = (key: keyof EmailInput) => (value: string) => setForm((f) => ({ ...f, [key]: value }));
  const save = useWorkspaceMutation({ mutationFn: () => channelsApi.saveEmail(form), invalidate: INVALIDATE, success: t("chEmailSaved") });
  const test = useWorkspaceMutation({ mutationFn: channelsApi.testEmail, invalidate: INVALIDATE, onSuccess: (r) => showResult(r, t) });
  const remove = useWorkspaceMutation({ mutationFn: channelsApi.removeEmail, invalidate: INVALIDATE, success: t("chDisconnected"), onSuccess: onClose });
  const askRemove = async () => {
    const ok = await confirmNative({ title: t("chEmailRemoveTitle"), message: t("chEmailRemoveBody"), confirmLabel: t("chDisconnect"), destructive: true });
    if (ok) remove.mutate();
  };
  const manage = data?.can_manage ?? false;
  const valid =
    HOST.test(form.host.trim()) &&
    EMAIL.test(form.from_address.trim()) &&
    (!form.reply_to_address.trim() || EMAIL.test(form.reply_to_address.trim())) &&
    (existing !== null || (form.username.trim() !== "" && form.password !== ""));
  const busy = save.isPending || test.isPending || remove.isPending;

  return (
    <AppSheet
      padded
      visible={visible}
      title={t("chEmail")}
      onClose={busy ? () => undefined : onClose}
      footer={manage ? <SazButton label={t("save")} loading={save.isPending} disabled={!valid || busy} onPress={() => save.mutate()} /> : undefined}
    >
      {data ? (
        <ScrollView contentContainerClassName="gap-4 pb-4" keyboardShouldPersistTaps="handled">
          {existing?.last_error ? <InfoBanner message={existing.last_error} /> : null}
          {existing && !existing.last_error ? (
            <Text className="font-sans text-[13px] text-muted">{existing.verified_at ? t("chEmailVerified") : t("chEmailNotVerified")}</Text>
          ) : null}
          <LabeledField label={t("chSmtpHost")} value={form.host} editable={manage} ltr autoCapitalize="none" placeholder="smtp.example.com" onChangeText={set("host")} />
          <PickerField
            label={t("chSmtpPort")}
            value={form.port}
            options={data.ports.map((p) => ({ value: p, label: String(p) }))}
            disabled={!manage}
            onChange={(port) => setForm((f) => ({ ...f, port }))}
          />
          <LabeledField
            label={t("chSmtpUser")}
            value={form.username}
            editable={manage}
            ltr
            autoCapitalize="none"
            placeholder={existing ? t("stoKeepCurrent") : undefined}
            onChangeText={set("username")}
          />
          <PasswordField label={t("chSmtpPassword")} value={form.password} placeholder={existing?.has_password ? t("stoKeepCurrent") : undefined} onChangeText={set("password")} />
          <LabeledField label={t("chFromAddress")} value={form.from_address} editable={manage} ltr autoCapitalize="none" keyboardType="email-address" onChangeText={set("from_address")} />
          <LabeledField label={t("chFromName")} value={form.from_name} editable={manage} maxLength={100} onChangeText={set("from_name")} />
          <LabeledField
            label={t("chReplyTo")}
            value={form.reply_to_address}
            editable={manage}
            ltr
            autoCapitalize="none"
            keyboardType="email-address"
            onChangeText={set("reply_to_address")}
          />
          {existing && manage ? (
            <View className="gap-2.5">
              <SazButton variant="outline" label={t("chEmailTest")} loading={test.isPending} disabled={busy} onPress={() => test.mutate()} />
              <SazButton variant="ghost" label={t("chDisconnect")} loading={remove.isPending} disabled={busy} onPress={() => void askRemove()} />
            </View>
          ) : null}
        </ScrollView>
      ) : query.isError ? (
        <ErrorState onRetry={() => void query.refetch()} />
      ) : (
        <SkeletonWorkspaceEditForm />
      )}
    </AppSheet>
  );
}
