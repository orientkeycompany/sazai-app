import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { Bot, Paperclip, SendHorizontal, StickyNote } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { SazButton } from "@/components/ui/SazButton";
import { rtlFlipStyle, rtlInputStyle } from "@/core/ui/rtlScroll";
import { cn } from "@/core/utils/cn";
import type { SendInput, UploadFile } from "@/data/api/inboxApi";
import { AttachSheet, DraftSheet, GifSheet, ProductSheet, SavedRepliesSheet, type AttachChoice } from "@/features/chat/ChatSheets";
import { useOwnTyping } from "@/features/chat/hooks";
import { useThemeColors } from "@/features/settings/theme";
import { useIsRtl } from "@/features/settings/ui";
import { confirmNative } from "@/core/ui/confirm";
import { showToast } from "@/state/toastStore";

const MAX_UPLOAD_BYTES = 16 * 1024 * 1024;

interface Props {
  conversationId: string;
  aiHandling: boolean;
  closed: boolean;
  sending: boolean;
  takingOver: boolean;
  onSend: (input: SendInput) => Promise<unknown>;
  onTakeOver: () => void;
}

export function Composer({ conversationId, aiHandling, closed, sending, takingOver, onSend, onTakeOver }: Props) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const isRtl = useIsRtl();
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState(false);
  const [sheet, setSheet] = useState<AttachChoice | "menu" | null>(null);
  const typing = useOwnTyping(conversationId);

  const change = (text: string) => {
    setDraft(text);
    if (!note) typing.onDraftChange(text);
  };

  const send = (extra: Partial<SendInput> = {}) => {
    const body = draft.trim();
    if (!body && !extra.media) return;
    typing.stop();
    void onSend({ body, isInternalNote: note, ...extra }).then(() => setDraft(""), () => undefined);
  };

  const sendAndClose = () => {
    void confirmNative({ title: t("chatSendAndClose"), confirmLabel: t("chatSendAndClose") }).then((ok) => {
      if (ok) send({ resolve: true });
    });
  };

  const upload = (file: UploadFile, size?: number | null) => {
    if (size && size > MAX_UPLOAD_BYTES) {
      showToast(t("chatFileTooBig"), { tone: "error" });
      return;
    }
    send({ media: file });
  };

  const pickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8 });
    const asset = result.canceled ? null : result.assets[0];
    if (!asset) return;
    upload(
      { uri: asset.uri, name: asset.fileName ?? `photo-${Date.now()}.jpg`, type: asset.mimeType ?? "image/jpeg" },
      asset.fileSize,
    );
  };

  const pickFile = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: ["application/pdf", "image/*", "audio/*", "video/mp4"],
      copyToCacheDirectory: true,
    });
    const asset = result.canceled ? null : result.assets[0];
    if (!asset) return;
    upload({ uri: asset.uri, name: asset.name, type: asset.mimeType ?? "application/octet-stream" }, asset.size);
  };

  const onPick = (choice: AttachChoice) => {
    setSheet(null);
    // Let the attach sheet finish closing before the next sheet or system picker opens.
    setTimeout(() => {
      if (choice === "photo") void pickPhoto();
      else if (choice === "file") void pickFile();
      else setSheet(choice);
    }, 250);
  };

  if (aiHandling && !note) {
    return (
      <View style={{ paddingBottom: Math.max(insets.bottom, 12) }} className="gap-2.5 border-t border-divider bg-surface px-4 pt-3">
        <View className="flex-row items-center gap-2">
          <Bot size={18} strokeWidth={1.9} color={colors.brand} />
          <Text className="flex-1 font-sans text-[13.5px] text-text2">{t("chatLockedAi")}</Text>
        </View>
        <View className="flex-row gap-2.5">
          <View className="flex-1">
            <SazButton compact label={t("chatTakeOver")} loading={takingOver} onPress={onTakeOver} />
          </View>
          <View className="flex-1">
            <SazButton compact variant="outline" label={t("chatAddNote")} onPress={() => setNote(true)} />
          </View>
        </View>
      </View>
    );
  }

  const canSend = draft.trim().length > 0 && !sending;

  return (
    <View
      style={{ paddingBottom: Math.max(insets.bottom, 10) }}
      className={cn("gap-2 border-t px-3 pt-2.5", note ? "border-warning/30 bg-warning-bg" : "border-divider bg-surface")}
    >
      <View accessibilityRole="tablist" className="flex-row gap-1.5 self-start">
        {[false, true].map((isNote) => {
          const active = note === isNote;
          return (
            <AnimatedPressable
              key={String(isNote)}
              onPress={() => setNote(isNote)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              className={cn("min-h-[32px] flex-row items-center gap-1 rounded-full px-3", active ? "bg-ink/90" : "bg-transparent")}
            >
              {isNote ? <StickyNote size={13} strokeWidth={2} color={active ? colors.page : colors.muted} /> : null}
              <Text className={cn("font-sans-semibold text-[12.5px]", active ? "text-page" : "text-muted")}>
                {isNote ? t("inbNote") : t("chatReply")}
              </Text>
            </AnimatedPressable>
          );
        })}
      </View>

      <View className="flex-row items-end gap-2">
        <AnimatedPressable
          onPress={() => setSheet("menu")}
          accessibilityRole="button"
          accessibilityLabel={t("chatAttach")}
          className="h-11 w-11 items-center justify-center rounded-full"
        >
          <Paperclip size={21} strokeWidth={1.8} color={colors.text2} />
        </AnimatedPressable>
        <TextInput
          value={draft}
          onChangeText={change}
          placeholder={note ? t("chatNoteHint") : closed ? t("chatReplyClosedHint") : t("chatReplyHint")}
          placeholderTextColor={colors.placeholder}
          multiline
          accessibilityLabel={note ? t("chatNoteHint") : t("chatReplyHint")}
          style={rtlInputStyle(isRtl)}
          className="max-h-[132px] min-h-[44px] flex-1 rounded-[22px] border border-border bg-surface px-4 py-2.5 font-sans text-[15px] text-ink"
        />
        <AnimatedPressable
          onPress={() => send()}
          onLongPress={canSend && !note ? sendAndClose : undefined}
          disabled={!canSend}
          accessibilityRole="button"
          accessibilityLabel={note ? t("chatSaveNote") : t("chatSend")}
          accessibilityHint={note ? undefined : t("chatSendHint")}
          className={cn("h-11 w-11 items-center justify-center rounded-full", canSend ? "bg-brand" : "bg-field")}
        >
          {sending ? (
            <ActivityIndicator size="small" color={canSend ? "#FFFFFF" : colors.brand} />
          ) : (
            <View style={rtlFlipStyle(isRtl)}>
              <SendHorizontal size={19} strokeWidth={2} color={canSend ? "#FFFFFF" : colors.faint} />
            </View>
          )}
        </AnimatedPressable>
      </View>

      <AttachSheet visible={sheet === "menu"} onPick={onPick} onClose={() => setSheet(null)} />
      <ProductSheet
        visible={sheet === "product"}
        onPick={(product, caption) => {
          setSheet(null);
          void onSend({ body: caption, productId: product.id });
        }}
        onClose={() => setSheet(null)}
      />
      <GifSheet
        visible={sheet === "gif"}
        onPick={(gif) => {
          setSheet(null);
          // The API has no GIF field: the link goes out as the message.
          void onSend({ body: gif.url, isInternalNote: note });
        }}
        onClose={() => setSheet(null)}
      />
      <SavedRepliesSheet
        visible={sheet === "replies"}
        onPick={(text) => {
          setSheet(null);
          change(draft ? `${draft} ${text}` : text);
        }}
        onClose={() => setSheet(null)}
      />
      <DraftSheet
        visible={sheet === "draft"}
        conversationId={conversationId}
        draft={draft}
        onUse={(text) => {
          setSheet(null);
          change(text);
        }}
        onClose={() => setSheet(null)}
      />
    </View>
  );
}
