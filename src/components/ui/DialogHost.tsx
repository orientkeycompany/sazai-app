import * as Haptics from "expo-haptics";
import { useEffect } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import Animated, { FadeIn, ZoomIn } from "react-native-reanimated";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { ThemedModal } from "@/components/ui/ThemedModal";
import { cn } from "@/core/utils/cn";
import { useDialogStore } from "@/state/dialogStore";
import { useModalLayerStore } from "@/state/modalLayerStore";

function DialogButton({ label, tone, onPress }: { label: string; tone: "primary" | "danger" | "cancel"; onPress: () => void }) {
  return (
    <AnimatedPressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className={cn(
        "min-h-[46px] flex-1 items-center justify-center rounded-[14px] px-4",
        tone === "danger" ? "bg-danger" : tone === "primary" ? "bg-brand" : "border border-border bg-surface",
      )}
    >
      <Text numberOfLines={1} className={cn("font-sans-semibold text-[15px]", tone === "cancel" ? "text-ink" : "text-white")}>
        {label}
      </Text>
    </AnimatedPressable>
  );
}

/** Front queued dialog, drawn inside whichever Modal is on top (a second iOS Modal over a sheet can fail to present). */
export function DialogOverlay() {
  const dialog = useDialogStore((s) => s.queue[0]);
  const settle = useDialogStore((s) => s.settle);
  const destructive = dialog?.actions.some((a) => a.tone === "danger") ?? false;

  useEffect(() => {
    if (dialog && destructive && Platform.OS !== "web") void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  }, [dialog, destructive]);

  if (!dialog) return null;
  const stacked = dialog.actions.length > 1;
  const cancel = () => settle(-1);

  return (
      <View className="absolute inset-0 items-center justify-center px-6">
        {/* Scrim fades as a sibling: fading a parent of native glass would stop it rendering. */}
        <Animated.View entering={FadeIn.duration(160)} className="absolute inset-0 bg-black/50">
          <Pressable className="flex-1" onPress={cancel} accessibilityRole="button" accessibilityLabel={dialog.cancelLabel} />
        </Animated.View>
        <Animated.View entering={ZoomIn.duration(180)} accessibilityViewIsModal accessibilityRole="alert" className="w-full max-w-[360px]">
        <GlassSurface variant="sheet" radius={24} className="gap-4 p-5">
          <View className="gap-1.5">
            <Text accessibilityRole="header" className="font-sans-bold text-[17px] text-ink">
              {dialog.title}
            </Text>
            {dialog.message ? <Text className="font-sans text-[14.5px] leading-[21px] text-muted">{dialog.message}</Text> : null}
          </View>
          {stacked ? (
            <View className="gap-2">
              {dialog.actions.map((a, i) => (
                <View key={a.label} className="flex-row">
                  <DialogButton label={a.label} tone={a.tone === "danger" ? "danger" : "primary"} onPress={() => settle(i)} />
                </View>
              ))}
              <View className="flex-row">
                <DialogButton label={dialog.cancelLabel} tone="cancel" onPress={cancel} />
              </View>
            </View>
          ) : (
            <View className="flex-row gap-2.5">
              <DialogButton label={dialog.cancelLabel} tone="cancel" onPress={cancel} />
              {dialog.actions[0] ? (
                <DialogButton
                  label={dialog.actions[0].label}
                  tone={dialog.actions[0].tone === "danger" ? "danger" : "primary"}
                  onPress={() => settle(0)}
                />
              ) : null}
            </View>
          )}
        </GlassSurface>
        </Animated.View>
      </View>
  );
}

/** Root host: owns a Modal only when no other Modal is open; otherwise the top Modal hosts the dialog. */
export function DialogHost() {
  const hasDialog = useDialogStore((s) => s.queue.length > 0);
  const covered = useModalLayerStore((s) => s.stack.length > 0);
  if (!hasDialog || covered) return null;
  return (
    <ThemedModal visible transparent animationType="none" statusBarTranslucent overlays={false} onRequestClose={() => useDialogStore.getState().settle(-1)}>
      <DialogOverlay />
    </ThemedModal>
  );
}
