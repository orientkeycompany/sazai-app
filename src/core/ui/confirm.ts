import i18n from "@/l10n/i18n";
import { showDialog } from "@/state/dialogStore";

interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
}

/** App confirm dialog (same look on iOS and Android); resolves true when the user confirms. */
export function confirmNative({
  title,
  message,
  confirmLabel,
  cancelLabel = i18n.t("cancel"),
  destructive = false,
}: ConfirmOptions): Promise<boolean> {
  return showDialog({
    title,
    message,
    cancelLabel,
    actions: [{ label: confirmLabel, tone: destructive ? "danger" : "default" }],
  }).then((index) => index === 0);
}
