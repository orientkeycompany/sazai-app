import { router } from "expo-router";
import { useThemeColors } from "@/features/settings/theme";
import { Plus } from "lucide-react-native";
import { memo, useCallback, useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, ScrollView, Switch, Text, View } from "react-native";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { AppSheet } from "@/components/ui/AppSheet";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { LabeledField } from "@/components/ui/LabeledField";
import type { PickerOption } from "@/components/ui/OptionPickerModal";
import { PickerField } from "@/components/ui/PickerField";
import { SazButton } from "@/components/ui/SazButton";
import { SkeletonWorkspaceList } from "@/components/ui/Skeleton";
import { editDeleteActions, openRowMenu, RowMenuButton, SwipeRow, type RowAction } from "@/components/ui/SwipeRow";
import { cn } from "@/core/utils/cn";
import {
  ConfirmSheet,
  EmptyState,
  ErrorState,
  Pill,
  SettingsPage,
  type PillTone,
} from "@/features/settings/ui";
import {
  usePlanLocked,
  useSettingsMutation,
  useSettingsQuery,
} from "@/features/settings/hooks";
import { matchesSearch, SearchField } from "@/features/crm/ui";
import { showToast } from "@/state/toastStore";

export type FieldValue = string | boolean | (string | number)[];
export type Values = Record<string, FieldValue>;

export type FieldDef =
  | {
      kind: "text" | "multiline" | "number" | "url";
      key: string;
      label: string;
      required?: boolean;
      placeholder?: string;
      ltr?: boolean;
    }
  | {
      kind: "select";
      key: string;
      label: string;
      options: PickerOption<string>[];
      required?: boolean;
    }
  | {
      kind: "multiselect";
      key: string;
      label: string;
      options: PickerOption<string>[];
    }
  | { kind: "switch"; key: string; label: string };

export interface CrudRow {
  title: string;
  /** Latin identifier (e.g. /shortcut) shown LTR on its own line. */
  code?: string;
  subtitle?: string;
  pill?: { label: string; tone?: PillTone };
}

export interface CrudAction {
  label: string;
  run: () => Promise<unknown>;
  success?: string;
}

interface CrudScreenProps<I extends { id: number }, D> {
  title: string;
  name: string;
  load: () => Promise<D>;
  items: (data: D) => I[];
  canManage: (data: D) => boolean;
  describe: (item: I, data: D) => CrudRow;
  fields: (data: D) => FieldDef[];
  initial: (item: I | null, data: D) => Values;
  toBody: (values: Values) => Record<string, unknown>;
  save: (id: number | null, body: Record<string, unknown>) => Promise<unknown>;
  remove?: (id: number) => Promise<unknown>;
  rowActions?: (item: I) => CrudAction[];
  header?: (data: D) => ReactNode;
  emptyAction?: (data: D) => ReactNode;
  requiresPlan?: boolean;
  copy: {
    add: string;
    edit: string;
    empty: string;
    emptyBody?: string;
    deleteTitle: (item: I) => string;
    deleteBody: string;
  };
}

const CHIP_LIMIT = 6;

export const Chip = memo(function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <AnimatedPressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      className={cn(
        "min-h-[40px] justify-center rounded-full border px-3.5",
        selected ? "border-brand bg-brand-soft" : "border-border bg-surface",
      )}
    >
      <Text
        className={cn(
          "font-sans-medium text-[13.5px]",
          selected ? "text-brand-dark" : "text-text2",
        )}
      >
        {label}
      </Text>
    </AnimatedPressable>
  );
});

interface FormFieldProps {
  def: FieldDef;
  value: FieldValue | undefined;
  error?: string;
  onChange: (key: string, value: FieldValue) => void;
}

function FormField({ def, value, error, onChange }: FormFieldProps) {
  const colors = useThemeColors();
  switch (def.kind) {
    case "switch":
      return (
        <View className="min-h-[48px] flex-row items-center justify-between gap-3">
          <Text className="flex-1 font-sans-medium text-[14.5px] text-ink">{def.label}</Text>
          <Switch
            value={value === true}
            onValueChange={(next) => onChange(def.key, next)}
            accessibilityLabel={def.label}
            trackColor={{ false: colors.border, true: colors.brand }}
            thumbColor="#FFFFFF"
          />
        </View>
      );
    case "select": {
      const current = typeof value === "string" ? value : "";
      if (def.options.length > CHIP_LIMIT) {
        return (
          <PickerField<string>
            label={def.label}
            value={current || null}
            options={def.options}
            required={def.required}
            error={error}
            onChange={(next) => onChange(def.key, next)}
          />
        );
      }
      return (
        <View className="gap-1.5">
          <Text className="font-sans-medium text-[13.5px] text-text2">{def.label}</Text>
          <View className="flex-row flex-wrap gap-2">
            {def.options.map((option) => (
              <Chip
                key={option.value}
                label={option.label}
                selected={current === option.value}
                onPress={() => onChange(def.key, option.value)}
              />
            ))}
          </View>
          {error ? (
            <Text accessibilityRole="alert" className="font-sans text-[12.5px] text-danger">
              {error}
            </Text>
          ) : null}
        </View>
      );
    }
    case "multiselect": {
      const picked = Array.isArray(value) ? value.map(String) : [];
      return (
        <View className="gap-1.5">
          <Text className="font-sans-medium text-[13.5px] text-text2">{def.label}</Text>
          <View className="flex-row flex-wrap gap-2">
            {def.options.map((option) => {
              const selected = picked.includes(option.value);
              return (
                <Chip
                  key={option.value}
                  label={option.label}
                  selected={selected}
                  onPress={() =>
                    onChange(
                      def.key,
                      selected
                        ? picked.filter((v) => v !== option.value)
                        : [...picked, option.value],
                    )
                  }
                />
              );
            })}
          </View>
        </View>
      );
    }
    default:
      return (
        <LabeledField
          label={def.label}
          required={def.required}
          showRequiredMark
          error={error}
          value={typeof value === "string" ? value : ""}
          onChangeText={(next) => onChange(def.key, next)}
          placeholder={def.placeholder}
          multiline={def.kind === "multiline"}
          keyboardType={
            def.kind === "number" ? "number-pad" : def.kind === "url" ? "url" : "default"
          }
          // URLs and left-to-right identifiers (shortcuts, slugs) are typed exactly: no capitals, no autocorrect.
          autoCapitalize={def.kind === "url" || def.ltr ? "none" : "sentences"}
          autoCorrect={def.kind !== "url" && !def.ltr}
          ltr={def.ltr || def.kind === "url" || def.kind === "number"}
          className={def.kind === "multiline" ? "min-h-[96px] pt-2" : undefined}
        />
      );
  }
}

interface ItemRowProps {
  row: CrudRow;
  onPress?: () => void;
  actions: RowAction[];
}

const ItemRow = memo(function ItemRow({ row, onPress, actions }: ItemRowProps) {
  const { t } = useTranslation();
  const body = (
    <View className="flex-row items-center gap-3 p-4">
      <View className="flex-1 gap-0.5">
        {row.code ? (
          <Text style={{ writingDirection: "ltr" }} className="self-start font-num text-[12.5px] text-muted">
            {row.code}
          </Text>
        ) : null}
        <Text className="font-sans-semibold text-[15px] text-ink">
          {row.title}
        </Text>
        {row.subtitle ? (
          <Text className="font-sans text-[13px] leading-[19px] text-muted">
            {row.subtitle}
          </Text>
        ) : null}
      </View>
      {row.pill ? <Pill label={row.pill.label} tone={row.pill.tone} /> : null}
    </View>
  );
  return (
    <SwipeRow actions={actions}>
      <GlassSurface variant="card" className="flex-row items-center">
        <View className="flex-1">
          {onPress ? (
            <AnimatedPressable
              onPress={onPress}
              onLongPress={actions.length ? () => openRowMenu(row.title, actions, t("cancel")) : undefined}
              accessibilityRole="button"
              accessibilityLabel={row.title}
            >
              {body}
            </AnimatedPressable>
          ) : (
            body
          )}
        </View>
        <RowMenuButton title={row.title} actions={actions} />
      </GlassSurface>
    </SwipeRow>
  );
});

/** Config-driven list + add/edit/delete sheet used by the simple settings collections. */
export function CrudScreen<I extends { id: number }, D>(props: CrudScreenProps<I, D>) {
  const { t } = useTranslation();
  const locked = usePlanLocked() && Boolean(props.requiresPlan);
  const query = useSettingsQuery(props.name, props.load, !locked);

  const [editing, setEditing] = useState<{ item: I | null } | null>(null);
  const [values, setValues] = useState<Values>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [deleting, setDeleting] = useState<I | null>(null);

  const closeForm = useCallback(() => {
    setEditing(null);
    setErrors({});
  }, []);

  const [search, setSearch] = useState("");

  const saveMutation = useSettingsMutation({
    mutationFn: (vars: { id: number | null; body: Record<string, unknown> }) =>
      props.save(vars.id, vars.body),
    invalidate: [props.name],
    success: t("saved"),
    onSuccess: closeForm,
  });

  const deleteMutation = useSettingsMutation({
    mutationFn: (id: number) => (props.remove ? props.remove(id) : Promise.resolve()),
    invalidate: [props.name],
    success: t("deleted"),
    onSuccess: () => {
      setDeleting(null);
      closeForm();
    },
  });

  const actionMutation = useSettingsMutation({
    mutationFn: (action: CrudAction) => action.run(),
    invalidate: [props.name],
    onSuccess: (_result, action) => {
      if (action.success) showToast(action.success, { tone: "success" });
    },
  });

  const data = query.data;
  const defs = useMemo(() => (data ? props.fields(data) : []), [data, props]);
  const manage = data ? props.canManage(data) : false;

  const openForm = useCallback(
    (item: I | null) => {
      if (!data) return;
      setValues(props.initial(item, data));
      setErrors({});
      setEditing({ item });
    },
    [data, props],
  );

  const onChange = useCallback((key: string, value: FieldValue) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => (prev[key] ? { ...prev, [key]: "" } : prev));
  }, []);

  const submit = useCallback(() => {
    const next: Record<string, string> = {};
    for (const def of defs) {
      if ("required" in def && def.required) {
        const v = values[def.key];
        if (typeof v !== "string" || v.trim().length === 0) next[def.key] = t("errRequired");
      }
    }
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    saveMutation.mutate({ id: editing?.item?.id ?? null, body: props.toBody(values) });
  }, [defs, values, editing, props, saveMutation, t]);

  const keyExtractor = useCallback((item: I) => String(item.id), []);
  const renderItem = useCallback(
    ({ item }: { item: I }) =>
      data ? (
        <ItemRow
          row={props.describe(item, data)}
          onPress={manage ? () => openForm(item) : undefined}
          actions={
            manage
              ? editDeleteActions(t, () => openForm(item), props.remove ? () => setDeleting(item) : undefined)
              : []
          }
        />
      ) : null,
    [data, manage, openForm, props, t],
  );

  const addButton = manage ? (
    <AnimatedPressable
      onPress={() => openForm(null)}
      accessibilityRole="button"
      accessibilityLabel={props.copy.add}
      className="h-10 w-10 items-center justify-center rounded-[12px] bg-brand"
    >
      <Plus size={19} strokeWidth={2} color="#FFFFFF" />
    </AnimatedPressable>
  ) : undefined;

  if (locked) {
    return (
      <SettingsPage title={props.title}>
        <EmptyState
          title={t("setPlanNeeded")}
          body={t("inbLockedBody")}
          action={
            <SazButton
              label={t("setSubscription")}
              onPress={() => router.push("/(app)/settings/billing")}
            />
          }
        />
      </SettingsPage>
    );
  }

  const allItems = data ? props.items(data) : [];
  const items = data && search ? allItems.filter((i) => { const r = props.describe(i, data); return matchesSearch(search, r.title, r.code, r.subtitle, r.pill?.label); }) : allItems;
  const actions = editing?.item ? (props.rowActions?.(editing.item) ?? []) : [];

  return (
    <SettingsPage title={props.title} right={addButton} scroll={false}>
      {data === undefined ? (
        query.isError ? (
          <ErrorState onRetry={() => void query.refetch()} />
        ) : (
          <SkeletonWorkspaceList rows={5} />
        )
      ) : (
        <>
        {allItems.length > 0 ? (
          <View className="pb-3">
            <SearchField value={search} onChange={setSearch} placeholder={t("searchHint")} />
          </View>
        ) : null}
        <FlatList
          data={items}
          keyExtractor={keyExtractor}
          keyboardDismissMode="on-drag"
          renderItem={renderItem}
          ItemSeparatorComponent={Separator}
          ListHeaderComponent={props.header ? <View className="pb-3">{props.header(data)}</View> : undefined}
          ListEmptyComponent={
            search ? (
              <EmptyState title={t("searchNoMatches")} />
            ) : (
              <EmptyState title={props.copy.empty} body={props.copy.emptyBody} action={props.emptyAction?.(data)} />
            )
          }
          contentContainerClassName="pb-12"
          showsVerticalScrollIndicator={false}
        />
        </>
      )}

      <AppSheet padded
        visible={editing !== null}
        title={editing?.item ? props.copy.edit : props.copy.add}
        onClose={saveMutation.isPending ? () => undefined : closeForm}
        onDelete={editing?.item && props.remove ? () => setDeleting(editing.item) : undefined}
        deleteLoading={deleteMutation.isPending}
        deleteDisabled={saveMutation.isPending}
        footer={
          <SazButton label={t("save")} loading={saveMutation.isPending} onPress={submit} />
        }
      >
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-3.5 pb-4">
          {defs.map((def) => (
            <FormField
              key={def.key}
              def={def}
              value={values[def.key]}
              error={errors[def.key] || undefined}
              onChange={onChange}
            />
          ))}
          {actions.map((action) => (
            <SazButton
              key={action.label}
              variant="outline"
              label={action.label}
              loading={actionMutation.isPending}
              onPress={() => actionMutation.mutate(action)}
            />
          ))}
        </ScrollView>
      </AppSheet>

      <ConfirmSheet
        visible={deleting !== null}
        title={deleting ? props.copy.deleteTitle(deleting) : ""}
        body={props.copy.deleteBody}
        confirmLabel={t("delete")}
        destructive
        loading={deleteMutation.isPending}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
        onClose={() => setDeleting(null)}
      />
    </SettingsPage>
  );
}

function Separator() {
  return <View className="h-2.5" />;
}
