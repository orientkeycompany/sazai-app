import { Package, Plus, Search, SlidersHorizontal, Trash2, Upload, X } from "lucide-react-native";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, Image, RefreshControl, ScrollView, Text, TextInput, View } from "react-native";

import { PlanGate } from "@/components/app/PlanGate";
import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { AppSheet } from "@/components/ui/AppSheet";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { SazButton } from "@/components/ui/SazButton";
import { SkeletonBox, SkeletonList } from "@/components/ui/Skeleton";
import { editDeleteActions, openRowMenu, SwipeRow, type RowAction } from "@/components/ui/SwipeRow";
import { confirmNative } from "@/core/ui/confirm";
import { cn } from "@/core/utils/cn";
import { money } from "@/core/utils/money";
import type { CursorPage } from "@/data/api/cursor";
import { productsApi } from "@/data/api/productsApi";
import { STOCK_FILTERS, type Product, type ProductSummary, type StockFilter } from "@/data/models/commerce";
import { useWorkspaceInfinite, useWorkspaceMutation, useWorkspaceQuery } from "@/data/query/workspaceQuery";
import { ImportSheet } from "@/features/products/ImportSheet";
import { ProductFormSheet } from "@/features/products/ProductFormSheet";
import { Chip } from "@/features/settings/CrudScreen";
import { usePlanLocked } from "@/features/settings/hooks";
import { useThemeColors } from "@/features/settings/theme";
import { EmptyState, ErrorState, Pill, SettingsPage, type PillTone } from "@/features/settings/ui";

const STOCK_LABEL: Record<StockFilter, string> = {
  all: "inbFolderAll",
  in_stock: "prdInStock",
  low: "prdLowStock",
  out: "prdOutOfStock",
  hidden: "prdHidden",
};

/** Stock pill: hidden beats stock level; untracked stock shows nothing. */
function stockPill(p: Product, low: number): { key: string; tone: PillTone; count?: number } | null {
  if (!p.is_active) return { key: "prdHidden", tone: "neutral" };
  if (p.stock_quantity === null) return null;
  if (p.stock_quantity <= 0) return { key: "prdOutOfStock", tone: "danger" };
  if (p.stock_quantity <= low) return { key: "prdLeft", tone: "warning", count: p.stock_quantity };
  return { key: "prdLeft", tone: "neutral", count: p.stock_quantity };
}

const ProductRow = memo(function ProductRow({
  item,
  currency,
  lowStock,
  manage,
  onEdit,
  onDelete,
}: {
  item: Product;
  currency: string;
  lowStock: number;
  manage: boolean;
  onEdit: (p: Product) => void;
  onDelete: (p: Product) => void;
}) {
  const { t, i18n } = useTranslation();
  const colors = useThemeColors();
  const pill = stockPill(item, lowStock);
  const pillLabel = pill ? t(pill.key, { count: pill.count }) : null;
  const price = money(item.price, currency, i18n.language);
  const actions: RowAction[] = manage ? editDeleteActions(t, () => onEdit(item), () => onDelete(item)) : [];

  const body = (
    <View className="flex-row items-center gap-3 p-3">
      <View className="h-12 w-12 items-center justify-center overflow-hidden rounded-xl bg-field">
        {item.image_url ? (
          <Image source={{ uri: item.image_url }} className="h-full w-full" resizeMode="cover" accessibilityIgnoresInvertColors />
        ) : (
          <Package size={20} strokeWidth={1.75} color={colors.faint} />
        )}
      </View>
      <View className="flex-1 gap-0.5">
        <Text numberOfLines={1} className={cn("font-sans-semibold text-[15px]", item.is_active ? "text-ink" : "text-muted")}>
          {item.name}
        </Text>
        <Text numberOfLines={1} className="font-sans text-[13px] text-muted">
          {[price, item.category, item.sku].filter(Boolean).join(" · ")}
        </Text>
      </View>
      {pill && pillLabel ? <Pill label={pillLabel} tone={pill.tone} /> : null}
    </View>
  );

  return (
    <SwipeRow actions={actions}>
      <GlassSurface variant="card" className="flex-row items-center">
        <View className="flex-1">
          {manage ? (
            <AnimatedPressable
              onPress={() => onEdit(item)}
              onLongPress={() => openRowMenu(item.name, actions, t("cancel"))}
              accessibilityRole="button"
              accessibilityLabel={[item.name, price, pillLabel].filter(Boolean).join(", ")}
            >
              {body}
            </AnimatedPressable>
          ) : (
            body
          )}
        </View>
        {manage ? (
          <AnimatedPressable
            onPress={() => onDelete(item)}
            accessibilityRole="button"
            accessibilityLabel={`${t("delete")}, ${item.name}`}
            hitSlop={6}
            className="me-2 h-11 w-11 items-center justify-center rounded-full"
          >
            <Trash2 size={18} strokeWidth={1.8} color={colors.danger} />
          </AnimatedPressable>
        ) : null}
      </GlassSurface>
    </SwipeRow>
  );
});

function Separator() {
  return <View className="h-2.5" />;
}

const Stats = memo(function Stats({ summary }: { summary: ProductSummary | undefined }) {
  const { t } = useTranslation();
  if (!summary) {
    return (
      <View className="flex-row gap-2 pb-3">
        {[0, 1, 2].map((i) => (
          <SkeletonBox key={i} className="h-[62px] flex-1 rounded-card" />
        ))}
      </View>
    );
  }
  const cells = [
    { label: t("prdActive"), value: summary.active },
    { label: t("prdLowStock"), value: summary.low_stock },
    { label: t("prdOutOfStock"), value: summary.out_of_stock },
  ];
  return (
    <View className="flex-row gap-2 pb-3">
      {cells.map((cell) => (
        <GlassSurface key={cell.label} variant="card" className="flex-1 gap-0.5 px-3 py-2.5">
          <Text className="font-sans-bold text-[17px] text-ink">{cell.value}</Text>
          <Text numberOfLines={1} className="font-sans text-[12px] text-muted">
            {cell.label}
          </Text>
        </GlassSurface>
      ))}
    </View>
  );
});

export function ProductsScreen({ openNew = false }: { openNew?: boolean }) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const locked = usePlanLocked();
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [stock, setStock] = useState<StockFilter>("all");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [form, setForm] = useState<{ product: Product | null } | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchText.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchText]);

  const summary = useWorkspaceQuery(["products-summary"], productsApi.summary, { enabled: !locked });
  const query = useWorkspaceInfinite<CursorPage<Product>>(
    ["products", { search, category, stock }],
    (cursor) => productsApi.list({ search, category, stock }, cursor),
    { staleTime: 60_000, enabled: !locked },
  );
  const items = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);
  const manage = summary.data?.can_manage ?? false;
  const currency = summary.data?.currency ?? "";
  const lowStock = summary.data?.low_stock_threshold ?? 5;

  useEffect(() => {
    if (openNew && manage) setForm({ product: null });
  }, [openNew, manage]);

  const remove = useWorkspaceMutation({
    mutationFn: (p: Product) => productsApi.remove(p.id),
    invalidate: ["products", "products-summary", "dashboard"],
    success: t("prdDeleted"),
    onSuccess: () => setForm(null),
  });

  const edit = useCallback((product: Product) => setForm({ product }), []);
  const askDelete = useCallback(
    async (product: Product) => {
      const ok = await confirmNative({ title: t("prdDeleteTitle", { name: product.name }), message: t("prdDeleteBody"), confirmLabel: t("delete"), destructive: true });
      if (ok) remove.mutate(product);
    },
    [remove, t],
  );
  const onDelete = useCallback((p: Product) => void askDelete(p), [askDelete]);

  const renderItem = useCallback(
    ({ item }: { item: Product }) => (
      <ProductRow item={item} currency={currency} lowStock={lowStock} manage={manage} onEdit={edit} onDelete={onDelete} />
    ),
    [currency, lowStock, manage, edit, onDelete],
  );
  const onEnd = useCallback(() => {
    if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
  }, [query]);
  const refresh = useCallback(() => {
    void query.refetch();
    void summary.refetch();
  }, [query, summary]);
  const filtering = category !== "" || stock !== "all";
  const filtered = filtering || search.length > 0;

  const header = manage ? (
    <View className="flex-row gap-2">
      <AnimatedPressable
        onPress={() => setImportOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={t("prdImport")}
        className="h-10 w-10 items-center justify-center rounded-[12px] border border-border bg-surface"
      >
        <Upload size={18} strokeWidth={1.9} color={colors.text2} />
      </AnimatedPressable>
      <AnimatedPressable
        onPress={() => setForm({ product: null })}
        accessibilityRole="button"
        accessibilityLabel={t("homeAddProduct")}
        className="h-10 w-10 items-center justify-center rounded-[12px] bg-brand"
      >
        <Plus size={19} strokeWidth={2} color="#FFFFFF" />
      </AnimatedPressable>
    </View>
  ) : undefined;

  return (
    <SettingsPage title={t("navProducts")} right={header} scroll={false} fallback="/(app)/(tabs)/home">
      <PlanGate>
        <Stats summary={summary.data} />
        <View className="flex-row items-center gap-2 pb-3">
          <GlassSurface variant="pill" className="h-11 flex-1 flex-row items-center gap-2 px-3.5">
            <Search size={17} strokeWidth={1.9} color={colors.faint} />
            <TextInput
              value={searchText}
              onChangeText={setSearchText}
              placeholder={t("prdSearchHint")}
              placeholderTextColor={colors.placeholder}
              returnKeyType="search"
              autoCorrect={false}
              accessibilityLabel={t("prdSearchHint")}
              className="flex-1 font-sans text-[15px] text-ink"
            />
            {searchText ? (
              <AnimatedPressable onPress={() => setSearchText("")} accessibilityRole="button" accessibilityLabel={t("inbClearSearch")} hitSlop={8}>
                <X size={16} strokeWidth={2} color={colors.faint} />
              </AnimatedPressable>
            ) : null}
          </GlassSurface>
          <AnimatedPressable
            onPress={() => setFiltersOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={t("prdFilters")}
            accessibilityState={{ selected: filtering }}
            className={cn("h-11 w-11 items-center justify-center rounded-full border", filtering ? "border-brand bg-brand-soft" : "border-border bg-surface")}
          >
            <SlidersHorizontal size={17} strokeWidth={1.9} color={filtering ? colors.brand : colors.text2} />
          </AnimatedPressable>
        </View>

        {query.data ? (
          <FlatList
            data={items}
            keyExtractor={(p) => String(p.id)}
            renderItem={renderItem}
            ItemSeparatorComponent={Separator}
            onEndReached={onEnd}
            onEndReachedThreshold={0.4}
            keyboardDismissMode="on-drag"
            contentContainerClassName="pb-12"
            refreshControl={<RefreshControl refreshing={query.isRefetching && !query.isFetchingNextPage} onRefresh={refresh} />}
            ListEmptyComponent={
              filtered ? (
                <EmptyState title={t("prdNoMatches")} />
              ) : (
                <EmptyState
                  title={t("prdEmptyTitle")}
                  body={t("prdEmptyBody")}
                  action={manage ? <SazButton label={t("homeAddProduct")} onPress={() => setForm({ product: null })} /> : undefined}
                />
              )
            }
            ListFooterComponent={
              query.isFetchingNextPage ? (
                <View className="py-4">
                  <ActivityIndicator color={colors.brand} />
                </View>
              ) : undefined
            }
          />
        ) : query.isError ? (
          <ErrorState onRetry={refresh} />
        ) : (
          <SkeletonList rows={7} />
        )}
      </PlanGate>

      <AppSheet padded visible={filtersOpen} title={t("prdFilters")} size="compact" onClose={() => setFiltersOpen(false)}>
        <ScrollView contentContainerClassName="gap-3 pb-6">
          <Text className="font-sans-medium text-[13.5px] text-text2">{t("prdStockLabel")}</Text>
          <View className="flex-row flex-wrap gap-2">
            {STOCK_FILTERS.map((key) => (
              <Chip key={key} label={t(STOCK_LABEL[key])} selected={stock === key} onPress={() => setStock(key)} />
            ))}
          </View>
          {summary.data && summary.data.categories.length > 0 ? (
            <>
              <Text className="font-sans-medium text-[13.5px] text-text2">{t("prdCategory")}</Text>
              <View className="flex-row flex-wrap gap-2">
                <Chip label={t("inbFolderAll")} selected={category === ""} onPress={() => setCategory("")} />
                {summary.data.categories.map((c) => (
                  <Chip key={c} label={c} selected={category === c} onPress={() => setCategory(c)} />
                ))}
              </View>
            </>
          ) : null}
          {filtering ? (
            <SazButton
              variant="ghost"
              label={t("prdClearFilters")}
              onPress={() => {
                setCategory("");
                setStock("all");
              }}
            />
          ) : null}
        </ScrollView>
      </AppSheet>

      <ProductFormSheet
        visible={form !== null}
        product={form?.product ?? null}
        categories={summary.data?.categories ?? []}
        onClose={() => setForm(null)}
        onDelete={onDelete}
      />
      <ImportSheet visible={importOpen} onClose={() => setImportOpen(false)} />
    </SettingsPage>
  );
}
