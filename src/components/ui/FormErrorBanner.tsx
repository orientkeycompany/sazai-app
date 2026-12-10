import { AlertCircle } from "lucide-react-native";
import { memo } from "react";
import { Text, View } from "react-native";

interface FormErrorBannerProps {
  message: string | null | undefined;
}

export const FormErrorBanner = memo(function FormErrorBanner({
  message,
}: FormErrorBannerProps) {
  if (!message) return null;

  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      className="flex-row items-start gap-2.5 rounded-field border border-danger/20 bg-danger-bg px-3.5 py-3"
    >
      <View className="pt-0.5">
        <AlertCircle size={18} strokeWidth={1.75} color="#B91C1C" />
      </View>
      <Text className="flex-1 font-sans text-[13.5px] leading-5 text-danger">
        {message}
      </Text>
    </View>
  );
});
