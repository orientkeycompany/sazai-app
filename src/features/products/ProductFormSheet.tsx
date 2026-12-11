import { zodResolver } from "@hookform/resolvers/zod";
import * as ImagePicker from "expo-image-picker";
import { ImagePlus, Trash2 } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Image, ScrollView, Text, View } from "react-native";
import { z } from "zod";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { AppSheet } from "@/components/ui/AppSheet";
import { LabeledField } from "@/components/ui/LabeledField";
import { SazButton } from "@/components/ui/SazButton";
import { asciiNumber } from "@/core/utils/money";
import type { UploadFile } from "@/data/api/inboxApi";
import { productsApi } from "@/data/api/productsApi";
import type { Product } from "@/data/models/commerce";
import { useWorkspaceMutation } from "@/data/query/workspaceQuery";
import { Chip } from "@/features/settings/CrudScreen";
import { useThemeColors } from "@/features/settings/theme";
import { ToggleRow } from "@/features/settings/ui";
import { showToast } from "@/state/toastStore";

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const PHOTO_EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

const numberText = (re: RegExp, key: string) =>
  z.string().trim().transform(asciiNumber).refine((v) => v === "" || re.test(v), key);

export const productSchema = z.object({
  name: z.string().trim().min(1, "errRequired").max(255, "prdErrTooLong"),
  price: z.string().trim().min(1, "errRequired").transform(asciiNumber).refine((v) => /^\d+(\.\d{1,2})?$/.test(v), "prdErrPrice"),
  sku: z.string().trim().max(64, "prdErrTooLong"),
  stock: numberText(/^\d{1,10}$/, "prdErrStock"),
  category: z.string().trim().max(120, "prdErrTooLong"),
  description: z.string().trim().max(5000, "prdErrTooLong"),
  isActive: z.boolean(),
});
type ProductValues = z.infer<typeof productSchema>;

const toValues = (p: Product | null): ProductValues => ({
  name: p?.name ?? "",
  price: p ? String(p.price) : "",
  sku: p?.sku ?? "",
  stock: p?.stock_quantity == null ? "" : String(p.stock_quantity),
  category: p?.category ?? "",
  description: p?.description ?? "",
  isActive: p?.is_active ?? true,
});

interface Props {
  visible: boolean;
  product: Product | null;
  categories: string[];
  onClose: () => void;
  onDelete: (product: Product) => void;
}

/** Add or edit a product, photo included (multipart). */
export function ProductFormSheet({ visible, product, categories, onClose, onDelete }: Props) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const [photo, setPhoto] = useState<UploadFile | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const { control, handleSubmit, reset, setValue, watch } = useForm<ProductValues>({
    resolver: zodResolver(productSchema),
    defaultValues: toValues(product),
  });

  useEffect(() => {
    if (!visible) return;
    reset(toValues(product));
    setPhoto(null);
    setRemovePhoto(false);
  }, [visible, product, reset]);

  const save = useWorkspaceMutation({
    mutationFn: (values: ProductValues) =>
      productsApi.save(product?.id ?? null, { ...values, image: photo ?? undefined, removeImage: removePhoto }),
    invalidate: ["products", "products-summary", "dashboard"],
    success: t("saved"),
    onSuccess: onClose,
  });

  const pickPhoto = async () => {
    // Cropping makes the picker hand back a JPEG, so iOS HEIC never reaches the upload.
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
    const asset = result.canceled ? null : result.assets[0];
    if (!asset) return;
    const type = asset.mimeType ?? "image/jpeg";
    if (!PHOTO_EXT[type]) return showToast(t("prdPhotoType"), { tone: "error" });
    if (asset.fileSize && asset.fileSize > MAX_PHOTO_BYTES) return showToast(t("prdPhotoTooBig"), { tone: "error" });
    // iOS may report the original .HEIC name for the cropped JPEG.
    setPhoto({ uri: asset.uri, name: `product-${Date.now()}.${PHOTO_EXT[type]}`, type });
    setRemovePhoto(false);
  };

  const preview = photo?.uri ?? (removePhoto ? null : product?.image_url ?? null);
  const category = watch("category");

  return (
    <AppSheet
      padded
      visible={visible}
      title={product ? t("prdEdit") : t("homeAddProduct")}
      onClose={save.isPending ? () => undefined : onClose}
      footer={<SazButton label={t("save")} loading={save.isPending} onPress={handleSubmit((v) => save.mutate(v))} />}
    >
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-3.5 pb-4">
        <View className="flex-row items-center gap-3">
          <AnimatedPressable
            onPress={() => void pickPhoto()}
            accessibilityRole="button"
            accessibilityLabel={preview ? t("prdChangePhoto") : t("prdAddPhoto")}
            className="h-20 w-20 items-center justify-center overflow-hidden rounded-card border border-border bg-field"
          >
            {preview ? (
              <Image source={{ uri: preview }} className="h-full w-full" resizeMode="cover" accessibilityIgnoresInvertColors />
            ) : (
              <ImagePlus size={24} strokeWidth={1.75} color={colors.text2} />
            )}
          </AnimatedPressable>
          <View className="flex-1 gap-1">
            <Text className="font-sans-semibold text-[14.5px] text-ink">{preview ? t("prdChangePhoto") : t("prdAddPhoto")}</Text>
            <Text className="font-sans text-[12.5px] text-muted">{t("prdPhotoHint")}</Text>
          </View>
          {preview ? (
            <AnimatedPressable
              onPress={() => {
                setPhoto(null);
                setRemovePhoto(Boolean(product?.image_url));
              }}
              accessibilityRole="button"
              accessibilityLabel={t("prdRemovePhoto")}
              hitSlop={6}
              className="h-11 w-11 items-center justify-center"
            >
              <Trash2 size={18} strokeWidth={1.8} color={colors.danger} />
            </AnimatedPressable>
          ) : null}
        </View>

        <Controller
          control={control}
          name="name"
          render={({ field, fieldState }) => (
            <LabeledField label={t("prdName")} required showRequiredMark value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} error={fieldState.error?.message && t(fieldState.error.message)} />
          )}
        />
        <View className="flex-row gap-3">
          <View className="flex-1">
            <Controller
              control={control}
              name="price"
              render={({ field, fieldState }) => (
                <LabeledField label={t("prdPrice")} required showRequiredMark keyboardType="decimal-pad" ltr value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} error={fieldState.error?.message && t(fieldState.error.message)} />
              )}
            />
          </View>
          <View className="flex-1">
            <Controller
              control={control}
              name="stock"
              render={({ field, fieldState }) => (
                <LabeledField label={t("prdStock")} placeholder={t("prdStockHint")} keyboardType="number-pad" ltr value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} error={fieldState.error?.message && t(fieldState.error.message)} />
              )}
            />
          </View>
        </View>
        <Controller
          control={control}
          name="sku"
          render={({ field, fieldState }) => (
            <LabeledField label={t("prdSku")} autoCapitalize="characters" autoCorrect={false} ltr value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} error={fieldState.error?.message && t(fieldState.error.message)} />
          )}
        />
        <Controller
          control={control}
          name="category"
          render={({ field, fieldState }) => (
            <LabeledField label={t("prdCategory")} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} error={fieldState.error?.message && t(fieldState.error.message)} />
          )}
        />
        {categories.length > 0 ? (
          <View className="-mt-1.5 flex-row flex-wrap gap-2">
            {categories.slice(0, 8).map((c) => (
              <Chip key={c} label={c} selected={category === c} onPress={() => setValue("category", c)} />
            ))}
          </View>
        ) : null}
        <Controller
          control={control}
          name="description"
          render={({ field, fieldState }) => (
            <LabeledField label={t("prdDescription")} multiline className="min-h-[96px] pt-2" value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} error={fieldState.error?.message && t(fieldState.error.message)} />
          )}
        />
        <Controller
          control={control}
          name="isActive"
          render={({ field }) => <ToggleRow title={t("prdVisible")} subtitle={t("prdVisibleSub")} value={field.value} onChange={field.onChange} />}
        />
        {product ? <SazButton variant="outline" label={t("delete")} disabled={save.isPending} onPress={() => onDelete(product)} /> : null}
      </ScrollView>
    </AppSheet>
  );
}
