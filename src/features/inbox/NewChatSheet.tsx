import { router, type Href } from "expo-router";
import { Check, Search } from "lucide-react-native";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, Text, TextInput, View } from "react-native";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { AppSheet } from "@/components/ui/AppSheet";
import { LabeledField } from "@/components/ui/LabeledField";
import { SazButton } from "@/components/ui/SazButton";
import { rtlInputStyle } from "@/core/ui/rtlScroll";
import { cn } from "@/core/utils/cn";
import { contactsApi } from "@/data/api/crmApi";
import { inboxApi } from "@/data/api/inboxApi";
import type { Contact } from "@/data/models/crm";
import { useWorkspaceMutation, useWorkspaceQuery } from "@/data/query/workspaceQuery";
import { ContactAvatar } from "@/features/inbox/channels";
import { useThemeColors } from "@/features/settings/theme";
import { useIsRtl } from "@/features/settings/ui";
import { SkeletonList } from "@/components/ui/Skeleton";

/** Start (or reopen) a chat with an existing contact, with an optional first message. */
export function NewChatSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const isRtl = useIsRtl();
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<Contact | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setSearch(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text]);

  const contacts = useWorkspaceQuery(["contacts-pick", search], () => contactsApi.list(search), {
    enabled: visible,
    staleTime: 60_000,
  });

  const close = () => {
    setText("");
    setPicked(null);
    setMessage("");
    onClose();
  };

  const start = useWorkspaceMutation({
    mutationFn: () => inboxApi.start({ contactId: picked?.id ?? "", message }),
    invalidate: ["inbox"],
    onSuccess: (conversation) => {
      close();
      router.push(`/chat/${conversation.id}` as Href);
    },
  });

  return (
    <AppSheet
      visible={visible}
      title={t("inbNewChat")}
      onClose={start.isPending ? () => undefined : close}
      footer={<SazButton label={t("inbStartChat")} loading={start.isPending} disabled={!picked} onPress={() => start.mutate()} />}
    >
      <View className="flex-1 gap-3 px-5 pt-3.5">
        <View className="h-11 flex-row items-center gap-2 rounded-field border border-border bg-field px-3.5">
          <Search size={17} strokeWidth={1.9} color={colors.faint} />
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={t("inbFindContact")}
            placeholderTextColor={colors.placeholder}
            autoCorrect={false}
            accessibilityLabel={t("inbFindContact")}
            style={rtlInputStyle(isRtl)}
            className="flex-1 font-sans text-[15px] text-ink"
          />
          {contacts.isFetching ? <ActivityIndicator size="small" color={colors.brand} /> : null}
        </View>

        <FlatList
          data={contacts.data?.items ?? []}
          keyExtractor={(c) => c.id}
          keyboardShouldPersistTaps="handled"
          className="flex-1"
          renderItem={({ item }) => {
            const active = picked?.id === item.id;
            return (
              <AnimatedPressable
                onPress={() => setPicked(active ? null : item)}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                className={cn("flex-row items-center gap-3 rounded-field px-2 py-2.5", active && "bg-brand-soft")}
              >
                <ContactAvatar name={item.full_name || item.phone || "?"} size={38} />
                <View className="flex-1">
                  <Text numberOfLines={1} className="font-sans-semibold text-[15px] text-ink">
                    {item.full_name || item.phone || item.email}
                  </Text>
                  {item.phone || item.email ? (
                    <Text numberOfLines={1} style={{ writingDirection: "ltr" }} className="font-sans text-[12.5px] text-muted">
                      {item.phone ?? item.email}
                    </Text>
                  ) : null}
                </View>
                {active ? <Check size={18} strokeWidth={2.2} color={colors.brand} /> : null}
              </AnimatedPressable>
            );
          }}
          ListEmptyComponent={
            contacts.isPending ? (
              <SkeletonList rows={4} />
            ) : (
              <Text className="py-6 text-center font-sans text-[14px] text-muted">{t("inbNoContacts")}</Text>
            )
          }
        />

        {picked ? (
          <LabeledField
            label={t("inbFirstMessage")}
            placeholder={t("inbFirstMessageHint")}
            value={message}
            onChangeText={setMessage}
            multiline
            className="min-h-[72px] pt-2"
          />
        ) : null}
      </View>
    </AppSheet>
  );
}
