import { Info } from "lucide-react-native";
import { useThemeColors } from "@/features/settings/theme";
import { memo } from "react";
import { Text, View } from "react-native";

interface InfoBannerProps {
  message: string | null | undefined;
}

export const InfoBanner = memo(function InfoBanner({
  message,
}: InfoBannerProps) {
  const colors = useThemeColors();
  if (!message) return null;

  return (
    <View
      accessibilityLiveRegion="polite"
      className="flex-row items-start gap-2.5 rounded-field border border-info/20 bg-info-bg px-3.5 py-3"
    >
      <View className="pt-0.5">
        <Info size={18} strokeWidth={1.75} color={colors.info} />
      </View>
      <Text className="flex-1 font-sans text-[13.5px] leading-[21px] text-info">
        {message}
      </Text>
    </View>
  );
});
