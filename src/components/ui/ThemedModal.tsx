import { VariableContextProvider } from "nativewind";
import { useEffect, useId, type ComponentProps } from "react";
import { Modal, View } from "react-native";

import { DialogOverlay } from "@/components/ui/DialogOverlay";
import { ToastHost } from "@/components/ui/ToastHost";
import { useThemeVars } from "@/features/settings/theme";
import { useTranslation } from "react-i18next";
import { findLanguage } from "@/l10n/languages";
import { useModalLayerStore } from "@/state/modalLayerStore";

interface ThemedModalProps extends ComponentProps<typeof Modal> {
  /** Set false for the dialog's own Modal so it does not host itself. */
  overlays?: boolean;
}

/** Modal that re-applies theme variables and text direction; the topmost one also hosts dialogs and toasts. */
export function ThemedModal({ children, overlays = true, ...props }: ThemedModalProps) {
  const vars = useThemeVars();
  const isRtl = findLanguage(useTranslation().i18n.language).rtl;
  const id = useId();
  const isTop = useModalLayerStore((s) => s.stack[s.stack.length - 1] === id);

  useEffect(() => {
    if (!overlays) return;
    const { push, remove } = useModalLayerStore.getState();
    push(id);
    return () => remove(id);
  }, [id, overlays]);

  return (
    <Modal {...props}>
      <VariableContextProvider value={vars}>
        <View style={{ flex: 1, direction: isRtl ? "rtl" : "ltr" }}>
          {children}
          {overlays && isTop ? (
            <>
              <DialogOverlay />
              <ToastHost />
            </>
          ) : null}
        </View>
      </VariableContextProvider>
    </Modal>
  );
}
