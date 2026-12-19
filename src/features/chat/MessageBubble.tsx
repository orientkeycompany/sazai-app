import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { AlertCircle, Bot, Check, CheckCheck, FileText, Music, PlayCircle, StickyNote, X } from "lucide-react-native";
import { memo, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { SkeletonBox } from "@/components/ui/Skeleton";
import { ActivityIndicator, Image, Linking, Modal, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { cn } from "@/core/utils/cn";
import { isSafeWebUrl } from "@/core/utils/safeUrl";
import { inboxApi } from "@/data/api/inboxApi";
import type { Message } from "@/data/models/inbox";
import { useScheme, useThemeColors } from "@/features/settings/theme";
import { findLanguage } from "@/l10n/languages";
import { showToast } from "@/state/toastStore";

/** Opens a message file: API-hosted files download with the session token first, others open directly. */
async function openMedia(url: string, fallbackName: string): Promise<void> {
  const source = await inboxApi.mediaSource(url);
  if (!source.headers) {
    if (!isSafeWebUrl(url)) throw new Error("Blocked unsafe URL");
    await Linking.openURL(url);
    return;
  }
  const name = url.split("/").pop()?.split("?")[0] || fallbackName;
  const target = `${FileSystem.cacheDirectory}${Date.now()}-${name}`;
  const { uri, status } = await FileSystem.downloadAsync(url, target, { headers: source.headers });
  if (status >= 400) throw new Error(`Download failed (${status})`);
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri);
}

const AuthImage = memo(function AuthImage({ url, label }: { url: string; label: string }) {
  const [source, setSource] = useState<{ uri: string; headers?: Record<string, string> } | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const { t, i18n } = useTranslation();
  const isRtl = findLanguage(i18n.language).rtl;
  const insets = useSafeAreaInsets();
  useEffect(() => {
    let live = true;
    void inboxApi.mediaSource(url).then((s) => live && setSource(s));
    return () => {
      live = false;
    };
  }, [url]);
  const colors = useThemeColors();
  if (failed) {
    return (
      <View className="h-[180px] w-[220px] items-center justify-center rounded-[14px] bg-field">
        <AlertCircle size={22} strokeWidth={1.8} color={colors.faint} />
      </View>
    );
  }
  return source ? (
    <>
      <AnimatedPressable onPress={() => setOpen(true)} accessibilityRole="imagebutton" accessibilityLabel={`${t("msgViewImage")}, ${label}`}>
        <Image
          source={source}
          accessibilityLabel={label}
          onError={() => setFailed(true)}
          resizeMode="cover"
          className="h-[200px] w-[230px] rounded-[14px] bg-field"
        />
      </AnimatedPressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)} statusBarTranslucent>
        <View style={{ direction: isRtl ? "rtl" : "ltr" }} className="flex-1 bg-black">
          <Image source={source} accessibilityLabel={label} resizeMode="contain" style={{ flex: 1 }} />
          <AnimatedPressable
            onPress={() => setOpen(false)}
            accessibilityRole="button"
            accessibilityLabel={t("close")}
            style={{ top: insets.top + 8 }}
            className="absolute end-4 h-11 w-11 items-center justify-center rounded-full bg-white/20"
          >
            <X size={22} strokeWidth={2} color="#FFFFFF" />
          </AnimatedPressable>
        </View>
      </Modal>
    </>
  ) : (
    <SkeletonBox className="h-[200px] w-[230px] rounded-[14px]" />
  );
});

function FileChip({ message, mine }: { message: Message; mine: boolean }) {
  const { t, i18n } = useTranslation();
  const isRtl = findLanguage(i18n.language).rtl;
  const colors = useThemeColors();
  const [busy, setBusy] = useState(false);
  const Icon = message.type === "audio" ? Music : message.type === "video" ? PlayCircle : FileText;
  const label = message.type === "audio" ? t("msgAudio") : message.type === "video" ? t("msgVideo") : t("msgFile");
  const tint = mine ? "#FFFFFF" : colors.brand;
  return (
    <AnimatedPressable
      disabled={busy || !message.media_url}
      onPress={() => {
        if (!message.media_url) return;
        setBusy(true);
        openMedia(message.media_url, label)
          .catch(() => showToast(t("msgOpenFailed"), { tone: "error" }))
          .finally(() => setBusy(false));
      }}
      accessibilityRole="button"
      accessibilityLabel={`${t("msgOpen")}, ${label}`}
      className={cn("min-h-[44px] flex-row items-center gap-2.5 rounded-[12px] px-3 py-2", mine ? "bg-white/15" : "bg-field")}
    >
      {busy ? <ActivityIndicator size="small" color={tint} /> : <Icon size={20} strokeWidth={1.8} color={tint} />}
      <Text className={cn("font-sans-semibold text-[14px]", mine ? "text-white" : "text-ink")}>{label}</Text>
    </AnimatedPressable>
  );
}

function StatusTick({ status }: { status: string | null }) {
  const props = { size: 14, strokeWidth: 2.2 } as const;
  if (status === "failed") return <AlertCircle {...props} color="#FCA5A5" />;
  if (status === "read") return <CheckCheck {...props} color="#A7F3D0" />;
  if (status === "delivered") return <CheckCheck {...props} color="rgba(255,255,255,0.8)" />;
  return <Check {...props} color="rgba(255,255,255,0.8)" />;
}

/** GIFs go out as a bare Tenor link (the API has no GIF field); any other link stays text. */
const isGifLink = (m: Message) =>
  m.type === "text" && /^https:\/\/media\d*\.tenor\.com\/[^\s?#]+\.gif(\?\S*)?$/i.test(m.content.trim());

export const MessageBubble = memo(function MessageBubble({
  message,
  time,
  showName = true,
}: {
  message: Message;
  time: string;
  /** False when the previous message came from the same sender: the name is not repeated. */
  showName?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const isRtl = findLanguage(i18n.language).rtl;
  const colors = useThemeColors();
  const dark = useScheme() === "dark";
  const note = message.is_internal_note;
  const fromContact = message.sender_type === "contact";
  const fromAi = message.sender_type === "ai";
  const system = message.sender_type === "system";
  const mine = !fromContact && !note && !system;
  const gif = isGifLink(message);
  const image = message.type === "image" && message.media_url;

  if (system) {
    return (
      <View className="items-center py-1.5">
        <Text className="rounded-full bg-field px-3 py-1 text-center font-sans text-[12px] text-muted">{message.content}</Text>
      </View>
    );
  }

  const who = !showName
    ? null
    : note
      ? `${t("inbNote")}${message.sender_name ? ` · ${message.sender_name}` : ""}`
      : fromAi
        ? t("inbAi")
        : !fromContact && message.sender_name
          ? message.sender_name
          : null;

  return (
    <View className={cn("max-w-[82%] gap-1 py-1", fromContact ? "self-start" : "self-end")}>
      {who ? (
        <View className={cn("flex-row items-center gap-1 px-1", fromContact ? "self-start" : "self-end")}>
          {fromAi ? <Bot size={12} strokeWidth={2} color={colors.brand} /> : null}
          {note ? <StickyNote size={12} strokeWidth={2} color={dark ? "#FACC15" : "#A16207"} /> : null}
          <Text className="font-sans-medium text-[12px] leading-[18px] text-muted">{who}</Text>
        </View>
      ) : null}
      <View
        className={cn(
          "gap-1.5 rounded-[18px] px-3.5 py-2.5",
          note ? "border" : fromContact ? "rounded-es-[6px] bg-field" : "rounded-ee-[6px] bg-brand",
        )}
        style={note ? { backgroundColor: dark ? "#3A2F0B" : "#FEF3C7", borderColor: dark ? "#8A6D1A" : "#F2D27A" } : undefined}
      >
        {image ? <AuthImage url={message.media_url ?? ""} label={t("msgPhoto")} /> : null}
        {gif ? <AuthImage url={message.content.trim()} label="GIF" /> : null}
        {!image && message.media_url && message.type !== "text" ? <FileChip message={message} mine={mine} /> : null}
        {message.content && !gif ? (
          <Text
            selectable
            className={cn("font-sans text-[15px] leading-[22px]", mine ? "text-white" : note ? "text-ink" : "text-ink")}
          >
            {message.content}
          </Text>
        ) : null}
        <View className="flex-row items-center justify-end gap-1">
          <Text className={cn("font-sans text-[12px] leading-[18px]", mine ? "text-white/75" : "text-muted")}>{time}</Text>
          {mine ? <StatusTick status={message.delivery_status} /> : null}
        </View>
      </View>
    </View>
  );
});
