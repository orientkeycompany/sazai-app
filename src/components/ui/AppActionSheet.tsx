import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { AppSheet } from "@/components/ui/AppSheet";
import type { RowAction } from "@/components/ui/SwipeRow";
import { rtlFlipStyle } from "@/core/ui/rtlScroll";
import { useThemeColors } from "@/features/settings/theme";
import { cn } from "@/core/utils/cn";
import { findLanguage } from "@/l10n/languages";
import { useActionSheetStore } from "@/state/actionSheetStore";

// Matches AppSheet's close animation so a follow-up dialog opens on an empty layer, not a closing sheet.
const AFTER_CLOSE_MS = 260;

function ActionRow({ action, first, isRtl, onPress }: { action: RowAction; first: boolean; isRtl: boolean; onPress: () => void }) {
  const colors = useThemeColors();
  const danger = action.tone === "danger";
  const Icon = action.Icon;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={action.label}
      style={({ pressed }) => ({ backgroundColor: pressed ? (danger ? colors["danger-bg"] : colors.field) : "transparent" })}
      className={cn("min-h-[52px] flex-row items-center gap-3 px-4", !first && "border-t border-divider")}
    >
      {Icon ? (
        <View style={action.flipRtl ? rtlFlipStyle(isRtl) : undefined}>
          <Icon size={18} strokeWidth={1.75} color={danger ? colors.danger : colors.ink} />
        </View>
      ) : null}
      <Text className={cn("font-sans-medium text-[15px]", danger ? "text-danger" : "text-ink")}>{action.label}</Text>
    </Pressable>
  );
}

/** App-wide action sheet for item menus; open it with openRowMenu(). */
export function AppActionSheet() {
  const isRtl = findLanguage(useTranslation().i18n.language).rtl;
  const open = useActionSheetStore((s) => s.open);
  const title = useActionSheetStore((s) => s.title);
  const subtitle = useActionSheetStore((s) => s.subtitle);
  const actions = useActionSheetStore((s) => s.actions);
  const hide = useActionSheetStore((s) => s.hide);

  const run = useCallback(
    (action: RowAction) => {
      hide();
      setTimeout(action.onPress, AFTER_CLOSE_MS);
    },
    [hide],
  );

  return (
    <AppSheet padded size="compact" visible={open} title={title} subtitle={subtitle} onClose={hide}>
      <View className="mb-2 overflow-hidden rounded-2xl border border-border bg-surface">
        {actions.map((action, i) => (
          <ActionRow key={action.key} action={action} first={i === 0} isRtl={isRtl} onPress={() => run(action)} />
        ))}
      </View>
    </AppSheet>
  );
}
