import * as DocumentPicker from "expo-document-picker";
import * as Sharing from "expo-sharing";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, Text, View } from "react-native";

import { AppSheet } from "@/components/ui/AppSheet";
import { FilterChips } from "@/components/ui/FilterChips";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { LabeledField } from "@/components/ui/LabeledField";
import { SazButton } from "@/components/ui/SazButton";
import { productsApi } from "@/data/api/productsApi";
import type { ImportResult } from "@/data/models/commerce";
import { useWorkspaceMutation } from "@/data/query/workspaceQuery";
import { showToast } from "@/state/toastStore";

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const INVALIDATE = ["products", "products-summary", "dashboard"];

type Mode = "file" | "website";

/** Import products from a CSV / Excel file or a public shop website. */
export function ImportSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<Mode>("file");
  const [url, setUrl] = useState("");
  const [result, setResult] = useState<ImportResult | null>(null);

  useEffect(() => {
    if (visible) setResult(null);
  }, [visible]);

  const importFile = useWorkspaceMutation({ mutationFn: productsApi.importFile, invalidate: INVALIDATE, onSuccess: setResult });
  const importSite = useWorkspaceMutation({ mutationFn: productsApi.importWebsite, invalidate: INVALIDATE, onSuccess: setResult });
  const template = useWorkspaceMutation({
    mutationFn: productsApi.downloadTemplate,
    onSuccess: (uri) => {
      void Sharing.isAvailableAsync().then((ok) =>
        ok ? Sharing.shareAsync(uri, { mimeType: "text/csv", UTI: "public.comma-separated-values-text" }) : undefined,
      );
    },
  });
  const busy = importFile.isPending || importSite.isPending;

  const pickFile = async () => {
    // Android often labels CSVs as octet-stream, so pick any file and check the extension.
    const picked = await DocumentPicker.getDocumentAsync({ type: "*/*", copyToCacheDirectory: true });
    const asset = picked.canceled ? null : picked.assets[0];
    if (!asset) return;
    if (!/\.(csv|xlsx|txt)$/i.test(asset.name)) return showToast(t("prdImportType"), { tone: "error" });
    if (asset.size && asset.size > MAX_FILE_BYTES) return showToast(t("prdImportTooBig"), { tone: "error" });
    setResult(null);
    importFile.mutate({ uri: asset.uri, name: asset.name, type: asset.mimeType ?? "text/csv" });
  };

  const siteValid = /^https?:\/\/\S+\.\S+/i.test(url.trim());

  return (
    <AppSheet padded visible={visible} title={t("prdImport")} onClose={busy ? () => undefined : onClose}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-3.5 pb-6">
        <FilterChips
          chips={[
            { key: "file", label: t("prdImportFile") },
            { key: "website", label: t("prdImportWebsite") },
          ]}
          value={mode}
          onChange={(next) => {
            setMode(next);
            setResult(null);
          }}
        />

        {mode === "file" ? (
          <>
            <Text className="font-sans text-[14px] leading-[21px] text-text2">{t("prdImportFileBody")}</Text>
            <SazButton label={t("prdChooseFile")} loading={importFile.isPending} disabled={busy} onPress={() => void pickFile()} />
            <SazButton variant="outline" label={t("prdTemplate")} loading={template.isPending} onPress={() => template.mutate()} />
          </>
        ) : (
          <>
            <Text className="font-sans text-[14px] leading-[21px] text-text2">{t("prdImportWebsiteBody")}</Text>
            <LabeledField
              label={t("prdWebsiteUrl")}
              placeholder="https://"
              value={url}
              onChangeText={setUrl}
              keyboardType="url"
              autoCapitalize="none"
              autoCorrect={false}
              ltr
            />
            <SazButton label={t("prdImportRun")} loading={importSite.isPending} disabled={busy || !siteValid} onPress={() => importSite.mutate(url)} />
          </>
        )}

        {result ? (
          <GlassSurface variant="card" className="gap-1.5 p-4">
            <Text className="font-sans-semibold text-[15px] text-ink">{result.message || t("prdImportDone")}</Text>
            <Text className="font-sans text-[13px] text-muted">
              {t("prdImportCounts", { created: result.created, updated: result.updated, skipped: result.skipped })}
            </Text>
            {result.errors.map((e) => (
              <View key={e}>
                <Text className="font-sans text-[13px] leading-[19px] text-danger">{e}</Text>
              </View>
            ))}
          </GlassSurface>
        ) : null}
      </ScrollView>
    </AppSheet>
  );
}
