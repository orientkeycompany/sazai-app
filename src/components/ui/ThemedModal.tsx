import { VariableContextProvider } from "nativewind";
import type { ComponentProps } from "react";
import { Modal, View } from "react-native";

import { useThemeVars } from "@/features/settings/theme";
import { useIsRtl } from "@/features/settings/ui";

/** Modal that re-applies theme variables and text direction: on web a Modal renders outside the themed root. */
export function ThemedModal({ children, ...props }: ComponentProps<typeof Modal>) {
  const vars = useThemeVars();
  const isRtl = useIsRtl();
  return (
    <Modal {...props}>
      <VariableContextProvider value={vars}>
        <View style={{ flex: 1, direction: isRtl ? "rtl" : "ltr" }}>{children}</View>
      </VariableContextProvider>
    </Modal>
  );
}
