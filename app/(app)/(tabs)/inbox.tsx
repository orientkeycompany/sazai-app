import { MessageSquare } from "lucide-react-native";
import { useThemeColors } from "@/features/settings/theme";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function InboxRoute() {
  const colors = useThemeColors();
  const { t } = useTranslation();

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-page px-5 pt-4 pb-28">
      <Text
        accessibilityRole="header"
        className="font-sans-bold text-[24px] text-ink"
      >
        {t("tabInbox")}
      </Text>
      <View className="flex-1 items-center justify-center gap-3">
        <View className="h-14 w-14 items-center justify-center rounded-full bg-brand-soft">
          <MessageSquare size={26} strokeWidth={1.75} color={colors.brand} />
        </View>
        <Text className="font-sans-semibold text-[16px] text-ink">
          {t("inboxEmptyTitle")}
        </Text>
        <Text className="max-w-[260px] text-center font-sans text-[13.5px] text-muted">
          {t("inboxEmptySubtitle")}
        </Text>
      </View>
    </SafeAreaView>
  );
}
