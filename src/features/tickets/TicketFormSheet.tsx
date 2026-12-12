import { router, type Href } from "expo-router";
import { X } from "lucide-react-native";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, ScrollView, Text, View } from "react-native";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { AppSheet } from "@/components/ui/AppSheet";
import { LabeledField } from "@/components/ui/LabeledField";
import { PickerField } from "@/components/ui/PickerField";
import { SazButton } from "@/components/ui/SazButton";
import { contactsApi, ticketsApi } from "@/data/api/crmApi";
import { TICKET_CATEGORIES, TICKET_PRIORITIES, type Contact } from "@/data/models/crm";
import { useWorkspaceMutation, useWorkspaceQuery } from "@/data/query/workspaceQuery";
import { SearchField, useDebounced } from "@/features/crm/ui";
import { ContactAvatar } from "@/features/inbox/channels";
import { Chip } from "@/features/settings/CrudScreen";
import { useThemeColors } from "@/features/settings/theme";

const UNASSIGNED = 0;

/** New ticket: pick the customer, then subject, priority, category and owner. */
export function TicketFormSheet({
  visible,
  assignees,
  onClose,
}: {
  visible: boolean;
  assignees: { id: number; name: string }[];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const [text, setText] = useState("");
  const search = useDebounced(text);
  const [contact, setContact] = useState<Contact | null>(null);
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<string>("medium");
  const [category, setCategory] = useState<string>("inquiry");
  const [assignee, setAssignee] = useState<number>(UNASSIGNED);

  useEffect(() => {
    if (!visible) return;
    setText("");
    setContact(null);
    setSubject("");
    setDescription("");
    setPriority("medium");
    setCategory("inquiry");
    setAssignee(UNASSIGNED);
  }, [visible]);

  const contacts = useWorkspaceQuery(["contacts-pick", search], () => contactsApi.list(search), { enabled: visible && !contact, staleTime: 60_000 });
  const create = useWorkspaceMutation({
    mutationFn: () =>
      ticketsApi.create({
        contact_id: contact?.id ?? "",
        subject,
        description,
        priority,
        category,
        assigned_user_id: assignee === UNASSIGNED ? null : assignee,
      }),
    invalidate: ["tickets"],
    success: t("tktCreated"),
    onSuccess: (ticket) => {
      onClose();
      router.push(`/tickets/${ticket.id}` as Href);
    },
  });
  const ready = contact !== null && subject.trim().length > 0;

  return (
    <AppSheet
      padded
      visible={visible}
      title={t("tktNew")}
      onClose={create.isPending ? () => undefined : onClose}
      footer={
        <View className="px-5 pt-2">
          <SazButton label={t("tktCreate")} loading={create.isPending} disabled={!ready} onPress={() => create.mutate()} />
        </View>
      }
    >
      <ScrollView contentContainerClassName="gap-3.5 pb-6" keyboardShouldPersistTaps="handled">
        <Text className="font-sans-medium text-[13.5px] text-text2">{t("tktCustomer")}</Text>
        {contact ? (
          <View className="flex-row items-center gap-3 rounded-field border border-brand bg-brand-soft px-3 py-2.5">
            <ContactAvatar name={contact.full_name || contact.phone || "?"} size={36} />
            <View className="flex-1">
              <Text numberOfLines={1} className="font-sans-semibold text-[15px] text-ink">
                {contact.full_name || contact.phone || contact.email}
              </Text>
              {contact.phone ? (
                <Text numberOfLines={1} style={{ writingDirection: "ltr" }} className="font-sans text-[12.5px] text-muted">
                  {contact.phone}
                </Text>
              ) : null}
            </View>
            <AnimatedPressable
              onPress={() => setContact(null)}
              accessibilityRole="button"
              accessibilityLabel={t("tktChangeCustomer")}
              hitSlop={8}
              className="h-9 w-9 items-center justify-center rounded-full"
            >
              <X size={17} strokeWidth={2} color={colors.text2} />
            </AnimatedPressable>
          </View>
        ) : (
          <View className="gap-1">
            <SearchField value={text} onChange={setText} placeholder={t("inbFindContact")} />
            {contacts.isPending ? (
              <ActivityIndicator className="py-4" color={colors.brand} />
            ) : (contacts.data?.items.length ?? 0) === 0 ? (
              <Text className="py-4 text-center font-sans text-[14px] text-muted">{t("inbNoContacts")}</Text>
            ) : (
              contacts.data?.items.slice(0, 8).map((c) => (
                <AnimatedPressable
                  key={c.id}
                  onPress={() => setContact(c)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: false }}
                  className="flex-row items-center gap-3 rounded-field px-2 py-2.5"
                >
                  <ContactAvatar name={c.full_name || c.phone || "?"} size={34} />
                  <View className="flex-1">
                    <Text numberOfLines={1} className="font-sans-semibold text-[14.5px] text-ink">
                      {c.full_name || c.phone || c.email}
                    </Text>
                    {c.phone ? (
                      <Text numberOfLines={1} style={{ writingDirection: "ltr" }} className="font-sans text-[12.5px] text-muted">
                        {c.phone}
                      </Text>
                    ) : null}
                  </View>
                </AnimatedPressable>
              ))
            )}
          </View>
        )}

        <LabeledField label={t("tktSubject")} required showRequiredMark maxLength={255} value={subject} onChangeText={setSubject} />
        <LabeledField label={t("tktDescription")} placeholder={t("tktDescriptionHint")} multiline maxLength={10000} value={description} onChangeText={setDescription} />

        <Text className="font-sans-medium text-[13.5px] text-text2">{t("tktPriority")}</Text>
        <View className="flex-row flex-wrap gap-2">
          {TICKET_PRIORITIES.map((p) => (
            <Chip key={p} label={t(`tktPriority_${p}`)} selected={priority === p} onPress={() => setPriority(p)} />
          ))}
        </View>
        <Text className="font-sans-medium text-[13.5px] text-text2">{t("tktCategory")}</Text>
        <View className="flex-row flex-wrap gap-2">
          {TICKET_CATEGORIES.map((c) => (
            <Chip key={c} label={t(`tktCategory_${c}`)} selected={category === c} onPress={() => setCategory(c)} />
          ))}
        </View>
        <PickerField
          label={t("tktAssignee")}
          value={assignee}
          searchable={assignees.length > 8}
          options={[{ value: UNASSIGNED, label: t("tktUnassigned") }, ...assignees.map((a) => ({ value: a.id, label: a.name }))]}
          onChange={setAssignee}
        />
      </ScrollView>
    </AppSheet>
  );
}
