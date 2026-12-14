import * as Clipboard from "expo-clipboard";
import { Copy, Share2 } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Share, Text, View } from "react-native";

import { SazButton } from "@/components/ui/SazButton";
import { useThemeColors } from "@/features/settings/theme";
import { showToast } from "@/state/toastStore";

/** Two-column grid of one-time recovery codes with copy and share. */
export function RecoveryCodes({ codes }: { codes: string[] }) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const text = codes.join("\n");

  return (
    <View className="gap-3">
      <View className="flex-row flex-wrap rounded-field bg-field px-3 py-2">
        {codes.map((code, index) => (
          <View key={code} className="w-1/2 flex-row items-center gap-2 py-1.5">
            <Text className="w-6 font-num text-[12px] text-muted">{index + 1}</Text>
            <Text selectable style={{ writingDirection: "ltr" }} className="font-num-medium text-[13.5px] text-ink">
              {code}
            </Text>
          </View>
        ))}
      </View>
      <View className="flex-row gap-2.5">
        <View className="flex-1">
          <SazButton
            compact
            variant="outline"
            label={t("tfaCopy")}
            icon={<Copy size={16} strokeWidth={1.9} color={colors.brand} />}
            onPress={() => {
              void Clipboard.setStringAsync(text).then(() => showToast(t("tfaCopied"), { tone: "success" }));
            }}
          />
        </View>
        <View className="flex-1">
          <SazButton
            compact
            variant="outline"
            label={t("tfaShare")}
            icon={<Share2 size={16} strokeWidth={1.9} color={colors.brand} />}
            onPress={() => void Share.share({ message: text })}
          />
        </View>
      </View>
    </View>
  );
}
