import { VariableContextProvider } from "nativewind";
import type { ComponentProps } from "react";
import { Modal, View } from "react-native";

import { useThemeVars } from "@/features/settings/theme";
import { useTranslation } from "react-i18next";
import { findLanguage } from "@/l10n/languages";

/** Modal that re-applies theme variables and text direction: on web a Modal renders outside the themed root. */
export function ThemedModal({ children, ...props }: ComponentProps<typeof Modal>) {
  const vars = useThemeVars();
  const isRtl = findLanguage(useTranslation().i18n.language).rtl;
  return (
    <Modal {...props}>
      <VariableContextProvider value={vars}>
        <View style={{ flex: 1, direction: isRtl ? "rtl" : "ltr" }}>{children}</View>
      </VariableContextProvider>
    </Modal>
  );
}
