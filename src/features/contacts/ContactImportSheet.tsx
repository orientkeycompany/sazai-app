import * as DocumentPicker from "expo-document-picker";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, ScrollView, Text, View } from "react-native";

import { AppSheet } from "@/components/ui/AppSheet";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { SazButton } from "@/components/ui/SazButton";
import { contactsApi, type ContactImportResult } from "@/data/api/crmApi";
import { useWorkspaceMutation } from "@/data/query/workspaceQuery";
import { StatRow } from "@/features/crm/ui";
import { showToast } from "@/state/toastStore";

// Backend limit: csv or txt, 10 MB.
const MAX_FILE_BYTES = 10 * 1024 * 1024;

/** Imports contacts from a CSV with full_name, phone, email and tags columns. */
export function ContactImportSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const [result, setResult] = useState<ContactImportResult | null>(null);

  useEffect(() => {
    if (visible) setResult(null);
  }, [visible]);

  const upload = useWorkspaceMutation({
    mutationFn: contactsApi.importCsv,
    invalidate: ["contacts", "contacts-summary"],
    onSuccess: setResult,
  });

  const pick = async () => {
    // Android often labels CSVs as octet-stream, so pick any file and check the extension.
    const picked = await DocumentPicker.getDocumentAsync({ type: "*/*", copyToCacheDirectory: true });
    const asset = picked.canceled ? null : picked.assets[0];
    if (!asset) return;
    if (!/\.(csv|txt)$/i.test(asset.name)) return showToast(t("ctcImportType"), { tone: "error" });
    if (asset.size && asset.size > MAX_FILE_BYTES) return showToast(t("ctcImportTooBig"), { tone: "error" });
    setResult(null);
    upload.mutate({ uri: asset.uri, name: asset.name, type: asset.mimeType ?? "text/csv" });
  };

  return (
    <AppSheet padded size="compact" visible={visible} title={t("ctcImport")} onClose={upload.isPending ? () => undefined : onClose}>
      <ScrollView contentContainerClassName="gap-3.5 pb-6">
        <Text className="font-sans text-[14px] leading-[21px] text-text2">{t("ctcImportBody")}</Text>
        <GlassSurface variant="card" className="p-3.5">
          <Text selectable style={{ fontFamily: Platform.select({ ios: "Menlo", default: "monospace" }) }} className="text-[12.5px] leading-[19px] text-ink">
            {"full_name,phone,email,tags\nAra Kamal,+9647501234567,ara@mail.com,\"vip,eid\""}
          </Text>
        </GlassSurface>
        <SazButton label={t("prdChooseFile")} loading={upload.isPending} onPress={() => void pick()} />
        {result ? (
          <View className="gap-2.5">
            <Text className="font-sans-semibold text-[15px] text-ink">{t("ctcImportDone")}</Text>
            <StatRow
              cells={[
                { label: t("ctcImportAdded"), value: result.imported },
                { label: t("ctcImportUpdated"), value: result.updated },
                { label: t("ctcImportSkipped"), value: result.skipped },
              ]}
            />
            {result.errors.map((e) => (
              <Text key={e} className="font-sans text-[13px] leading-[19px] text-danger">
                {e}
              </Text>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </AppSheet>
  );
}
