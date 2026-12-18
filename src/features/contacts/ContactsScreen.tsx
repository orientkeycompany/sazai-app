import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Upload } from "lucide-react-native";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { FlatList, RefreshControl, ScrollView, Text, View } from "react-native";
import { z } from "zod";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { AppSheet } from "@/components/ui/AppSheet";
import { FilterChips } from "@/components/ui/FilterChips";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { LabeledField } from "@/components/ui/LabeledField";
import { SazButton } from "@/components/ui/SazButton";
import { ContactListSkeleton } from "@/components/ui/Skeleton";
import { TopProgressBar } from "@/components/ui/TopProgressBar";
import { metaLine } from "@/core/utils/bidi";
import { useFilterDim, usePullRefresh, useSwapSkeleton } from "@/core/ui/filterLoading";
import Animated from "react-native-reanimated";
import { editDeleteActions, openRowMenu, RowMenuButton, SwipeRow } from "@/components/ui/SwipeRow";
import { confirmNative } from "@/core/ui/confirm";
import type { CursorPage } from "@/data/api/cursor";
import { contactsApi } from "@/data/api/crmApi";
import { CONTACT_TABS, type Contact, type ContactTab } from "@/data/models/crm";
import { useWorkspaceInfinite, useWorkspaceMutation, useWorkspaceQuery } from "@/data/query/workspaceQuery";
import { HeaderButton, ListFooter, ListSeparator, SearchField, useDebounced } from "@/features/crm/ui";
import { ContactImportSheet } from "@/features/contacts/ContactImportSheet";
import { CustomerSheet } from "@/features/customers/CustomerSheet";
import { useThemeColors } from "@/features/settings/theme";
import { EmptyState, ErrorState, Pill, SettingsPage, ToggleRow } from "@/features/settings/ui";

const TAB_LABEL: Record<ContactTab, string> = { all: "inbFolderAll", needs_reply: "ctcNeedsReply", assigned_to_me: "ctcMine" };

const schema = z.object({
  full_name: z.string().max(255),
  phone: z.string().trim().min(1, "ctcPhoneRequired").max(30),
  email: z.union([z.literal(""), z.email("ctcEmailInvalid")]),
  company: z.string().max(255),
  notes: z.string().max(1000),
  tags: z.string(),
});
type FormValues = z.infer<typeof schema>;

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (parts.length > 1 ? `${parts[0][0]}${parts[parts.length - 1][0]}` : (parts[0]?.slice(0, 2) ?? "?")).toUpperCase();
}

function ContactFormSheet({ contact, visible, onClose }: { contact: Contact | null; visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const { control, handleSubmit, reset } = useForm<FormValues>({ resolver: zodResolver(schema) });
  useEffect(() => {
    if (visible) {
      reset({
        full_name: contact?.full_name ?? "",
        phone: contact?.phone ?? "",
        email: contact?.email ?? "",
        company: contact?.company ?? "",
        notes: contact?.notes ?? "",
        tags: contact?.tags.join(", ") ?? "",
      });
    }
  }, [visible, contact, reset]);

  const save = useWorkspaceMutation({
    mutationFn: (v: FormValues) => contactsApi.save(contact?.id ?? null, v),
    invalidate: ["contacts", "contacts-summary", "contact"],
    success: t(contact ? "ctcUpdated" : "ctcCreated"),
    onSuccess: onClose,
  });
  const optOut = useWorkspaceMutation({
    mutationFn: () => contactsApi.toggleOptOut(contact?.id ?? ""),
    invalidate: ["contacts", "contact"],
    success: t("custOptOutSaved"),
    onSuccess: onClose,
  });

  const field = (name: keyof FormValues, label: string, extra: Partial<React.ComponentProps<typeof LabeledField>> = {}) => (
    <Controller
      control={control}
      name={name}
      render={({ field: f, fieldState }) => (
        <LabeledField label={label} value={f.value} onChangeText={f.onChange} onBlur={f.onBlur} error={fieldState.error?.message && t(fieldState.error.message)} {...extra} />
      )}
    />
  );

  return (
    <AppSheet
      padded
      visible={visible}
      title={t(contact ? "ctcEdit" : "ctcAdd")}
      onClose={onClose}
      footer={
        <SazButton label={t("save")} loading={save.isPending} onPress={handleSubmit((v) => save.mutate(v))} />
      }
    >
      <ScrollView contentContainerClassName="gap-3 pb-6" keyboardShouldPersistTaps="handled">
        {field("full_name", t("ctcName"))}
        {field("phone", t("ctcPhone"), { required: true, showRequiredMark: true, keyboardType: "phone-pad", ltr: true })}
        {field("email", t("ctcEmail"), { keyboardType: "email-address", autoCapitalize: "none", ltr: true })}
        {field("company", t("ctcCompany"))}
        {field("tags", t("ctcTags"), { placeholder: t("ctcTagsHint"), autoCapitalize: "none" })}
        {field("notes", t("ctcNotes"), { multiline: true })}
        {contact ? (
          <GlassSurface variant="card">
            <ToggleRow
              title={t("ctcOptedOut")}
              subtitle={t("ctcOptedOutBody")}
              value={contact.opted_out}
              disabled={optOut.isPending}
              onChange={() => optOut.mutate()}
            />
          </GlassSurface>
        ) : null}
      </ScrollView>
    </AppSheet>
  );
}

const ContactRow = memo(function ContactRow({
  item,
  canManage,
  canDelete,
  onOpen,
  onEdit,
  onDelete,
}: {
  item: Contact;
  canManage: boolean;
  canDelete: boolean;
  onOpen: (c: Contact) => void;
  onEdit: (c: Contact) => void;
  onDelete: (c: Contact) => void;
}) {
  const { t } = useTranslation();
  const name = item.full_name || item.phone || t("ctcUnnamed");
  const actions = editDeleteActions(t, canManage ? () => onEdit(item) : undefined, canDelete ? () => onDelete(item) : undefined);
  const meta = metaLine([item.phone, item.conversations_count ? t("ctcChats", { count: item.conversations_count }) : null, item.tags.slice(0, 2).join(", ")]);
  return (
    <SwipeRow actions={actions}>
      <GlassSurface variant="card" className="flex-row items-center">
        <AnimatedPressable
          onPress={() => onOpen(item)}
          onLongPress={() => openRowMenu(name, actions, t("cancel"))}
          accessibilityRole="button"
          accessibilityLabel={name}
          className="flex-1 flex-row items-center gap-3 p-3"
        >
          <View className="h-11 w-11 items-center justify-center rounded-full bg-brand-soft">
            <Text className="font-sans-bold text-[14px] text-brand">{initials(name)}</Text>
          </View>
          <View className="flex-1 gap-0.5">
            <Text className="font-sans-semibold text-[15px] text-ink">
              {name}
            </Text>
            <Text className="font-sans text-[13px] text-muted">
              {meta}
            </Text>
          </View>
          {item.opted_out ? <Pill label={t("ctcOptedOutShort")} tone="warning" /> : null}
        </AnimatedPressable>
        <RowMenuButton title={name} actions={actions} />
      </GlassSurface>
    </SwipeRow>
  );
});

export function ContactsScreen() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<ContactTab>("all");
  const [searchText, setSearchText] = useState("");
  const search = useDebounced(searchText);
  const [form, setForm] = useState<{ contact: Contact | null } | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const colors = useThemeColors();

  const summary = useWorkspaceQuery(["contacts-summary"], contactsApi.summary, { staleTime: 60_000 });
  const query = useWorkspaceInfinite<CursorPage<Contact>>(["contacts", { tab, search }], (cursor) => contactsApi.list(search, cursor, tab), {
    keepPrevious: true,
  });
  const filterDim = useFilterDim(query.isPlaceholderData);
  const swapping = useSwapSkeleton(query.isPlaceholderData);
  const items = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);
  const canManage = summary.data?.can_manage ?? false;
  const canDelete = summary.data?.can_delete ?? false;

  const remove = useWorkspaceMutation({
    mutationFn: (c: Contact) => contactsApi.remove(c.id),
    invalidate: ["contacts", "contacts-summary"],
    success: t("ctcDeleted"),
  });
  const askDelete = useCallback(
    (c: Contact) =>
      void confirmNative({
        title: t("ctcDeleteTitle", { name: c.full_name || c.phone }),
        message: t("ctcDeleteBody"),
        confirmLabel: t("delete"),
        destructive: true,
      }).then((ok) => ok && remove.mutate(c)),
    [remove, t],
  );
  const edit = useCallback((c: Contact) => setForm({ contact: c }), []);
  const openContact = useCallback((c: Contact) => setViewing(c.id), []);
  const renderItem = useCallback(
    ({ item }: { item: Contact }) => (
      <ContactRow item={item} canManage={canManage} canDelete={canDelete} onOpen={openContact} onEdit={edit} onDelete={askDelete} />
    ),
    [canManage, canDelete, openContact, edit, askDelete],
  );
  const onEnd = useCallback(() => {
    if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
  }, [query]);
  const refresh = useCallback(() => {
    void query.refetch();
    void summary.refetch();
  }, [query, summary]);
  const { pulling, onRefresh } = usePullRefresh(useCallback(() => Promise.all([query.refetch(), summary.refetch()]), [query, summary]));

  const chips = CONTACT_TABS.map((k) => ({ key: k, label: t(TAB_LABEL[k]), count: summary.data?.[k] }));

  return (
    <SettingsPage
      title={t("navContacts")}
      scroll={false}
      fallback="/(app)/(tabs)/home"
      right={
        canManage ? (
          <View className="flex-row gap-2">
            <HeaderButton label={t("ctcImport")} onPress={() => setImporting(true)}>
              <Upload size={18} strokeWidth={1.9} color={colors.text2} />
            </HeaderButton>
            <HeaderButton primary label={t("ctcAdd")} onPress={() => setForm({ contact: null })}>
              <Plus size={19} strokeWidth={2} color="#FFFFFF" />
            </HeaderButton>
          </View>
        ) : undefined
      }
    >
      <View className="gap-3 pb-3">
        <SearchField value={searchText} onChange={setSearchText} placeholder={t("ctcSearchHint")} />
        <FilterChips chips={chips} value={tab} onChange={setTab} maxVisible={3} />
        <TopProgressBar visible={query.isPlaceholderData} />
      </View>
      {query.data && !swapping ? (
        <Animated.FlatList
          data={items}
          keyExtractor={(c) => c.id}
          renderItem={renderItem}
          ItemSeparatorComponent={ListSeparator}
          onEndReached={onEnd}
          onEndReachedThreshold={0.4}
          initialNumToRender={10}
          maxToRenderPerBatch={8}
          windowSize={7}
          keyboardDismissMode="on-drag"
          style={filterDim}
          pointerEvents={query.isPlaceholderData ? "none" : "auto"}
          contentContainerClassName="pb-12"
          refreshControl={<RefreshControl refreshing={pulling} onRefresh={onRefresh} tintColor={colors.brand} colors={[colors.brand]} />}
          ListEmptyComponent={
            search || tab !== "all" ? (
              <EmptyState title={t("ctcNoMatches")} />
            ) : (
              <EmptyState
                title={t("ctcEmptyTitle")}
                body={t("ctcEmptyBody")}
                action={canManage ? <SazButton label={t("ctcAdd")} onPress={() => setForm({ contact: null })} /> : undefined}
              />
            )
          }
          ListFooterComponent={<ListFooter loading={query.isFetchingNextPage} />}
        />
      ) : query.isError ? (
        <ErrorState onRetry={refresh} />
      ) : (
        <ContactListSkeleton rows={8} />
      )}
      <ContactFormSheet visible={form !== null} contact={form?.contact ?? null} onClose={() => setForm(null)} />
      <ContactImportSheet visible={importing} onClose={() => setImporting(false)} />
      <CustomerSheet contactId={viewing} onClose={() => setViewing(null)} />
    </SettingsPage>
  );
}
