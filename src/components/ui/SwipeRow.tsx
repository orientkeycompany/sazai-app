import * as Haptics from "expo-haptics";
import { EllipsisVertical, Pencil, Trash2, type LucideIcon } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Platform, Pressable, Text, View } from "react-native";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from "react-native-gesture-handler/ReanimatedSwipeable";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { rtlFlipStyle } from "@/core/ui/rtlScroll";
import { useThemeColors } from "@/features/settings/theme";
import { useActionSheetStore } from "@/state/actionSheetStore";
import { findLanguage } from "@/l10n/languages";

export interface RowAction {
  key: string;
  label: string;
  Icon?: LucideIcon;
  tone?: "brand" | "danger" | "neutral";
  flipRtl?: boolean;
  onPress: () => void;
}

/** Standard edit / delete pair; omit either by passing undefined. */
export function editDeleteActions(
  t: (key: string) => string,
  onEdit?: () => void,
  onDelete?: () => void,
): RowAction[] {
  const actions: RowAction[] = [];
  if (onEdit) actions.push({ key: "edit", label: t("rowEdit"), Icon: Pencil, tone: "brand", onPress: onEdit });
  if (onDelete) actions.push({ key: "delete", label: t("delete"), Icon: Trash2, tone: "danger", onPress: onDelete });
  return actions;
}

/** Opens the app action sheet: the long-press / more-button fallback for swipe actions. */
export function openRowMenu(title: string, actions: RowAction[], _cancelLabel?: string): void {
  if (actions.length === 0) return;
  useActionSheetStore.getState().show(title, actions);
}

/** Visible fallback for swipe actions: one action shows its own icon, several open the menu. */
export function RowMenuButton({ title, actions }: { title: string; actions: RowAction[] }) {
  const { t, i18n } = useTranslation();
  const colors = useThemeColors();
  const isRtl = findLanguage(i18n.language).rtl;
  if (actions.length === 0) return null;
  const single = actions.length === 1 ? actions[0] : null;
  const Icon = single?.Icon ?? EllipsisVertical;
  return (
    <AnimatedPressable
      onPress={() => (single ? single.onPress() : openRowMenu(title, actions, t("cancel")))}
      accessibilityRole="button"
      accessibilityLabel={single ? `${single.label}, ${title}` : `${t("rowMore")}, ${title}`}
      hitSlop={6}
      className="me-1.5 h-10 w-10 items-center justify-center rounded-full"
    >
      <View style={single?.flipRtl ? rtlFlipStyle(isRtl) : undefined}>
        <Icon size={18} strokeWidth={1.9} color={single?.tone === "danger" ? colors.danger : colors.text2} />
      </View>
    </AnimatedPressable>
  );
}

/** Hides the action layer at rest so it never peeks through a rounded or translucent row. */
function ActionsLayer({ progress, children }: { progress: SharedValue<number>; children: ReactNode }) {
  const style = useAnimatedStyle(() => ({ opacity: progress.value > 0.01 ? 1 : 0 }));
  return <Animated.View style={[{ flexDirection: "row" }, style]}>{children}</Animated.View>;
}

// One open row at a time across every list.
let openRow: SwipeableMethods | null = null;

interface SwipeRowProps {
  actions: RowAction[];
  children: ReactNode;
  /** Row inside a grouped card: opaque row, square full-height actions. */
  grouped?: boolean;
}

/** Row with swipe actions revealed from either side and matching accessibility actions. */
export function SwipeRow({ actions, children, grouped = false }: SwipeRowProps) {
  const { i18n } = useTranslation();
  const colors = useThemeColors();
  const isRtl = findLanguage(i18n.language).rtl;
  const self = useRef<SwipeableMethods>(null);
  const dir = isRtl ? "rtl" : "ltr";

  // A row that unmounts while open (deleted, list refreshed) must not stay as the "open row".
  useEffect(() => {
    const methods = self.current;
    return () => {
      if (openRow !== null && (openRow === methods || openRow === self.current)) openRow = null;
    };
  }, []);

  const makeRenderer = useCallback(
    (side: "left" | "right") => (progress: SharedValue<number>, _t: unknown, methods: SwipeableMethods) => (
      <ActionsLayer progress={progress}>
      <View
        style={[{ direction: dir }, grouped ? null : side === "right" ? { paddingLeft: 8 } : { paddingRight: 8 }]}
        className={grouped ? "flex-row items-stretch" : "flex-row items-stretch gap-2"}
      >
        {actions.map((action) => {
          const bg =
            action.tone === "danger" ? colors.danger : action.tone === "brand" ? colors.brand : colors.text2;
          const Icon = action.Icon;
          return (
            <Pressable
              key={action.key}
              onPress={() => {
                methods.close();
                action.onPress();
              }}
              accessibilityRole="button"
              accessibilityLabel={action.label}
              style={({ pressed }) => ({ backgroundColor: bg, opacity: pressed ? 0.85 : 1 })}
              className={grouped ? "w-[76px] items-center justify-center gap-1" : "w-[76px] items-center justify-center gap-1 rounded-card"}
            >
              {Icon ? (
                <View style={action.flipRtl ? rtlFlipStyle(isRtl) : undefined}>
                  <Icon size={19} strokeWidth={1.9} color="#FFFFFF" />
                </View>
              ) : null}
              <Text className="font-sans-semibold text-[12px] text-white">
                {action.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      </ActionsLayer>
    ),
    [actions, colors, grouped, dir],
  );

  const renderRight = useMemo(() => makeRenderer("right"), [makeRenderer]);
  const renderLeft = useMemo(() => makeRenderer("left"), [makeRenderer]);

  if (actions.length === 0) return <>{children}</>;

  return (
    <View
      accessibilityActions={actions.map((a) => ({ name: a.key, label: a.label }))}
      onAccessibilityAction={(e) => actions.find((a) => a.key === e.nativeEvent.actionName)?.onPress()}
    >
      <ReanimatedSwipeable
        ref={self}
        containerStyle={{ direction: "ltr" }}
        friction={1.6}
        overshootFriction={8}
        rightThreshold={40}
        leftThreshold={40}
        renderRightActions={renderRight}
        renderLeftActions={renderLeft}
        onSwipeableWillOpen={() => {
          if (openRow && openRow !== self.current) openRow.close();
          openRow = self.current;
          if (Platform.OS !== "web") void Haptics.selectionAsync();
        }}
        onSwipeableClose={() => {
          if (openRow === self.current) openRow = null;
        }}
      >
        <View style={[{ direction: dir }, grouped ? { backgroundColor: colors.surface } : null]}>{children}</View>
      </ReanimatedSwipeable>
    </View>
  );
}
