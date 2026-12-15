import { memo, useEffect, useState } from "react";
import { Image, Text, View } from "react-native";

import { env } from "@/core/config/env";

/** Relative storage paths are served from the API host. */
export function avatarSource(url: string | null | undefined): string | null {
  if (!url) return null;
  return /^https?:\/\//i.test(url) ? url : `${env.apiBaseUrl}/${url.replace(/^\/+/, "")}`;
}

/** Profile photo, or the first letter of the name when there is none (or it fails to load). */
export const UserAvatar = memo(function UserAvatar({
  name,
  url,
  size = 40,
  className = "bg-brand-soft",
  textClassName = "text-brand-dark",
}: {
  name: string;
  url?: string | null;
  size?: number;
  className?: string;
  textClassName?: string;
}) {
  const uri = avatarSource(url);
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [uri]);
  const letter = name.trim().charAt(0).toUpperCase() || "S";

  return (
    <View
      style={{ width: size, height: size, borderRadius: size / 2 }}
      className={`items-center justify-center overflow-hidden ${className}`}
    >
      {uri && !failed ? (
        <Image
          source={{ uri }}
          onError={() => setFailed(true)}
          style={{ width: size, height: size }}
          accessibilityIgnoresInvertColors
        />
      ) : (
        <Text
          style={{ fontSize: size * 0.42, textAlignVertical: "center", includeFontPadding: false }}
          className={`font-sans-bold ${textClassName}`}
        >
          {letter}
        </Text>
      )}
    </View>
  );
});
