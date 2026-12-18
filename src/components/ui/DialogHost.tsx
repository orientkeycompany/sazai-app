import { DialogOverlay } from "@/components/ui/DialogOverlay";
import { ThemedModal } from "@/components/ui/ThemedModal";
import { useDialogStore } from "@/state/dialogStore";
import { useModalLayerStore } from "@/state/modalLayerStore";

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
