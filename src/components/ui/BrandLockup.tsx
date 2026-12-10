import { memo } from "react";
import { Image, Text, View } from "react-native";

import { BRAND_ICON } from "@/core/assets/brand";

interface BrandLockupProps {
  size?: number;
}

export const BrandLockup = memo(function BrandLockup({
  size = 28,
}: BrandLockupProps) {
  return (
    <View className="flex-row items-center gap-2.5">
      <Image
        source={BRAND_ICON}
        fadeDuration={0}
        style={{ width: size, height: size, borderRadius: Math.round(size * 0.28) }}
        resizeMode="cover"
        accessibilityIgnoresInvertColors
      />
      <Text className="font-sans-bold text-[17px] tracking-tight text-ink">
        Saz AI
      </Text>
    </View>
  );
});
