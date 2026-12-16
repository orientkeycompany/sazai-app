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

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Orders: flat rows with name and order line on the left, total and status pill on the right. */
export const OrderListSkeleton = memo(function OrderListSkeleton({ rows = 7 }: { rows?: number }) {
  return (
    <View>
      {range(rows).map((i) => (
        <View key={i}>
          {i > 0 ? <View className="h-px bg-divider" /> : null}
          <View className="flex-row items-center gap-3 px-1 py-3">
            <View className="flex-1 gap-2">
              <SkeletonBox className="h-4 w-32 rounded-md" />
              <SkeletonBox className="h-3.5 w-48 rounded-md" />
            </View>
            <View className="items-end gap-2">
              <SkeletonBox className="h-4 w-16 rounded-md" />
              <SkeletonBox className="h-5 w-14 rounded-full" />
            </View>
          </View>
        </View>
      ))}
    </View>
  );
});

/** Card row: leading shape, title and meta lines, optional trailing pill. */
const MediaCardRows = memo(function MediaCardRows({
  rows,
  size,
  round,
  pill = true,
  padding = "p-3",
}: {
  rows: number;
  size: string;
  round: string;
  pill?: boolean;
  padding?: string;
}) {
  return (
    <View className="gap-2.5">
      {range(rows).map((i) => (
        <GlassSurface key={i} variant="card">
          <View className={cn("flex-row items-center gap-3", padding)}>
            <SkeletonBox className={cn(size, round)} />
            <View className="flex-1 gap-2">
              <SkeletonBox className="h-4 w-3/5 rounded-md" />
              <SkeletonBox className="h-3.5 w-4/5 rounded-md" />
            </View>
            {pill ? <SkeletonBox className="h-5 w-14 rounded-full" /> : null}
          </View>
        </GlassSurface>
      ))}
    </View>
  );
});

/** Products: 48px rounded thumbnail, name and price lines, stock pill. */
export const ProductListSkeleton = memo(function ProductListSkeleton({ rows = 7 }: { rows?: number }) {
  return <MediaCardRows rows={rows} size="h-12 w-12" round="rounded-xl" />;
});

/** Posts: 56px thumbnail, caption and meta lines, automation pill. */
export const PostListSkeleton = memo(function PostListSkeleton({ rows = 6 }: { rows?: number }) {
  return <MediaCardRows rows={rows} size="h-14 w-14" round="rounded-xl" />;
});

/** Contacts: 44px avatar circle, name and meta lines. */
export const ContactListSkeleton = memo(function ContactListSkeleton({ rows = 8 }: { rows?: number }) {
  return <MediaCardRows rows={rows} size="h-11 w-11" round="rounded-full" pill={false} />;
});

/** Notifications: 36px icon tile, category and time line, two-line title. */
export const NotificationListSkeleton = memo(function NotificationListSkeleton({ rows = 7 }: { rows?: number }) {
  return (
    <View className="gap-2.5">
      {range(rows).map((i) => (
        <GlassSurface key={i} variant="card">
          <View className="flex-row items-start gap-3 p-3.5">
            <SkeletonBox className="h-9 w-9 rounded-[10px]" />
            <View className="flex-1 gap-2">
              <SkeletonBox className="h-3 w-28 rounded-md" />
              <SkeletonBox className="h-4 w-full rounded-md" />
              <SkeletonBox className="h-4 w-2/3 rounded-md" />
            </View>
          </View>
        </GlassSurface>
      ))}
    </View>
  );
});

/** Campaigns: name and meta with status pill, then a stats line. */
export const CampaignListSkeleton = memo(function CampaignListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <View className="gap-2.5">
      {range(rows).map((i) => (
        <GlassSurface key={i} variant="card">
          <View className="gap-2.5 p-3.5">
            <View className="flex-row items-center gap-3">
              <View className="flex-1 gap-2">
                <SkeletonBox className="h-4 w-1/2 rounded-md" />
                <SkeletonBox className="h-3.5 w-4/5 rounded-md" />
              </View>
              <SkeletonBox className="h-5 w-16 rounded-full" />
            </View>
            <SkeletonBox className="h-3 w-3/5 rounded-md" />
          </View>
        </GlassSurface>
      ))}
    </View>
  );
});

/** Tickets: subject with priority pill, then meta with status pill. */
export const TicketListSkeleton = memo(function TicketListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <View className="gap-2.5">
      {range(rows).map((i) => (
        <GlassSurface key={i} variant="card">
          <View className="gap-2.5 p-3.5">
            <View className="flex-row items-start gap-2">
              <SkeletonBox className="h-4 flex-1 rounded-md" />
              <SkeletonBox className="h-5 w-14 rounded-full" />
            </View>
            <View className="flex-row items-center gap-2">
              <SkeletonBox className="h-3 flex-1 rounded-md" />
              <SkeletonBox className="h-5 w-16 rounded-full" />
            </View>
          </View>
        </GlassSurface>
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
