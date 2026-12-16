import { router, type Href } from "expo-router";
import { Search } from "lucide-react-native";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, Text, TextInput, View } from "react-native";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { AppSheet } from "@/components/ui/AppSheet";
import { rtlInputStyle } from "@/core/ui/rtlScroll";
import { contactsApi } from "@/data/api/crmApi";
import { inboxApi } from "@/data/api/inboxApi";
import type { Contact } from "@/data/models/crm";
import { useWorkspaceMutation, useWorkspaceQuery } from "@/data/query/workspaceQuery";
import { ContactAvatar } from "@/features/inbox/channels";
import { useThemeColors } from "@/features/settings/theme";
import { useIsRtl } from "@/features/settings/ui";
import { SkeletonList } from "@/components/ui/Skeleton";

/** Tap a contact to open their chat (reuses the existing conversation or creates one). */
export function NewChatSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const isRtl = useIsRtl();
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");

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
    onClose();
  };

  const start = useWorkspaceMutation({
    mutationFn: (contact: Contact) => inboxApi.start({ contactId: contact.id }),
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
            return (
              <AnimatedPressable
                onPress={() => start.mutate(item)}
                disabled={start.isPending}
                accessibilityRole="button"
                className="flex-row items-center gap-3 rounded-field px-2 py-2.5"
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
      </View>
    </AppSheet>
  );
}
