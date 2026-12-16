import { memo, useEffect } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { GlassSurface } from "@/components/ui/GlassSurface";
import { cn } from "@/core/utils/cn";

interface SkeletonBoxProps {
  className?: string;
  style?: StyleProp<ViewStyle>;
}

export const SkeletonBox = memo(function SkeletonBox({
  className,
  style,
}: SkeletonBoxProps) {
  const opacity = useSharedValue(0.45);

  useEffect(() => {
    opacity.value = withRepeat(withTiming(0.85, { duration: 780 }), -1, true);
    return () => {
      cancelAnimation(opacity);
    };
  }, [opacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[animatedStyle, style]}
      className={cn("rounded-lg bg-divider", className)}
    />
  );
});

export const SkeletonField = memo(function SkeletonField({
  multiline = false,
}: {
  multiline?: boolean;
}) {
  return (
    <View className="gap-1.5">
      <SkeletonBox className="h-3.5 w-28 rounded-md" />
      <SkeletonBox
        className={cn(
          "w-full rounded-field",
          multiline ? "h-[96px]" : "h-12",
        )}
      />
    </View>
  );
});

export const SkeletonWorkspaceEditForm = memo(
  function SkeletonWorkspaceEditForm() {
    return (
      <View className="gap-4">
        <GlassSurface variant="card" className="p-4 gap-3.5">
          <SkeletonField />
          <SkeletonField />
          <SkeletonField />
          <SkeletonField />
          <SkeletonField />
        </GlassSurface>

        <GlassSurface variant="card" className="p-4 gap-3.5">
          <SkeletonField />
          <SkeletonField />
          <SkeletonField />
          <SkeletonField multiline />
        </GlassSurface>

        <SkeletonBox className="h-[50px] w-full rounded-full" />
      </View>
    );
  },
);

export const SkeletonWorkspaceList = memo(function SkeletonWorkspaceList({
  rows = 3,
}: {
  rows?: number;
}) {
  return (
    <View className="gap-2.5">
      {Array.from({ length: rows }).map((_, idx) => (
        <GlassSurface key={idx} variant="card">
          <View className="flex-row items-center gap-3 p-4">
            <SkeletonBox className="h-10 w-10 rounded-full" />
            <View className="flex-1 gap-1.5">
              <SkeletonBox className="h-4 w-36 rounded-md" />
              <SkeletonBox className="h-3 w-20 rounded-md" />
            </View>
            <SkeletonBox className="h-6 w-6 rounded-full" />
          </View>
        </GlassSurface>
      ))}
    </View>
  );
});

/** Inbox cold load: circular avatar, two text lines and a timestamp, matching InboxRow. */
export const InboxListSkeleton = memo(function InboxListSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <View>
      {Array.from({ length: rows }).map((_, idx) => (
        <View key={idx} className="flex-row items-center gap-3 px-1 py-3">
          <SkeletonBox className="h-11 w-11 rounded-full" />
          <View className="flex-1 gap-2">
            <View className="flex-row items-center gap-2">
              <SkeletonBox className="h-4 flex-1 rounded-md" />
              <SkeletonBox className="h-3 w-10 rounded-md" />
            </View>
            <SkeletonBox className="h-3.5 w-4/5 rounded-md" />
          </View>
        </View>
      ))}
    </View>
  );
});

/** Load-more footer: two compact rows instead of a bare spinner. */
export const ListFooterSkeleton = memo(function ListFooterSkeleton({ avatar = true }: { avatar?: boolean }) {
  return (
    <View className="gap-2.5 pt-3">
      {[0, 1].map((idx) => (
        <View key={idx} className="flex-row items-center gap-3 px-1">
          {avatar ? <SkeletonBox className="h-9 w-9 rounded-full" /> : null}
          <View className="flex-1 gap-1.5">
            <SkeletonBox className="h-3.5 w-2/5 rounded-md" />
            <SkeletonBox className="h-3 w-4/5 rounded-md" />
          </View>
        </View>
      ))}
    </View>
  );
});

/** Card rows with an optional leading avatar: the default list placeholder. */
export const SkeletonList = memo(function SkeletonList({
  rows = 6,
  avatar = true,
}: {
  rows?: number;
  avatar?: boolean;
}) {
  return (
    <View className="gap-2.5">
      {Array.from({ length: rows }).map((_, idx) => (
        <GlassSurface key={idx} variant="card">
          <View className="flex-row items-center gap-3 p-3.5">
            {avatar ? <SkeletonBox className="h-10 w-10 rounded-xl" /> : null}
            <View className="flex-1 gap-2">
              <SkeletonBox className="h-3 w-24 rounded-md" />
              <SkeletonBox className="h-4 w-4/5 rounded-md" />
            </View>
          </View>
        </GlassSurface>
      ))}
    </View>
  );
});
