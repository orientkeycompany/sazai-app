import { Link } from "expo-router";
import { Text, View } from "react-native";

export default function NotFoundScreen() {
  return (
    <View className="flex-1 items-center justify-center gap-3 bg-canvas px-6">
      <Text className="font-sans-semibold text-[18px] text-ink">
        Page not found
      </Text>
      <Link href="/(auth)/login" className="font-sans-semibold text-[14px] text-brand-dark">
        Go to sign in
      </Link>
    </View>
  );
}
