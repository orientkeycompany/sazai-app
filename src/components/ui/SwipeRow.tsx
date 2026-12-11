import * as Haptics from "expo-haptics";
import { Pencil, Trash2, type LucideIcon } from "lucide-react-native";
import { useCallback, useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ActionSheetIOS, Alert, Platform, Pressable, Text, View } from "react-native";
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from "react-native-gesture-handler/ReanimatedSwipeable";

import { useThemeColors } from "@/features/settings/theme";
import { findLanguage } from "@/l10n/languages";

export interface RowAction {
  key: string;
  label: string;
  Icon?: LucideIcon;
  tone?: "brand" | "danger" | "neutral";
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

/** Native action menu: the long-press fallback for swipe actions. */
export function openRowMenu(title: string, actions: RowAction[], cancelLabel: string): void {
  if (actions.length === 0) return;
  if (Platform.OS === "ios") {
    const options = [...actions.map((a) => a.label), cancelLabel];
    const destructive = actions.findIndex((a) => a.tone === "danger");
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title,
        options,
        cancelButtonIndex: actions.length,
        destructiveButtonIndex: destructive >= 0 ? destructive : undefined,
      },
      (index) => actions[index]?.onPress(),
    );
    return;
  }
  // Android alerts hold at most three buttons: cancel plus two actions.
  Alert.alert(title, undefined, [
    { text: cancelLabel, style: "cancel" },
    ...actions.slice(0, 2).map((a) => ({
      text: a.label,
      style: a.tone === "danger" ? ("destructive" as const) : ("default" as const),
      onPress: a.onPress,
    })),
  ]);
}

// One open row at a time across every list.
let openRow: SwipeableMethods | null = null;

interface SwipeRowProps {
  actions: RowAction[];
  children: ReactNode;
  /** Row inside a grouped card: opaque row, square full-height actions. */
  grouped?: boolean;
}

/** Row with trailing swipe actions (leading in RTL) and matching accessibility actions. */
export function SwipeRow({ actions, children, grouped = false }: SwipeRowProps) {
  const { i18n } = useTranslation();
  const colors = useThemeColors();
  const isRtl = findLanguage(i18n.language).rtl;
  const self = useRef<SwipeableMethods>(null);

  const renderActions = useCallback(
    (_p: unknown, _t: unknown, methods: SwipeableMethods) => (
      <View className={grouped ? "flex-row items-stretch" : "flex-row items-stretch gap-2 ps-2"}>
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
              {Icon ? <Icon size={19} strokeWidth={1.9} color="#FFFFFF" /> : null}
              <Text numberOfLines={1} className="font-sans-semibold text-[12px] text-white">
                {action.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    ),
    [actions, colors, grouped],
  );

  if (actions.length === 0) return <>{children}</>;

  return (
    <View
      accessibilityActions={actions.map((a) => ({ name: a.key, label: a.label }))}
      onAccessibilityAction={(e) => actions.find((a) => a.key === e.nativeEvent.actionName)?.onPress()}
    >
      <ReanimatedSwipeable
        ref={self}
        friction={1.6}
        overshootFriction={8}
        rightThreshold={40}
        leftThreshold={40}
        renderRightActions={isRtl ? undefined : renderActions}
        renderLeftActions={isRtl ? renderActions : undefined}
        onSwipeableWillOpen={() => {
          if (openRow && openRow !== self.current) openRow.close();
          openRow = self.current;
          if (Platform.OS !== "web") void Haptics.selectionAsync();
        }}
        onSwipeableClose={() => {
          if (openRow === self.current) openRow = null;
        }}
      >
        {grouped ? <View style={{ backgroundColor: colors.surface }}>{children}</View> : children}
      </ReanimatedSwipeable>
    </View>
  );
}
