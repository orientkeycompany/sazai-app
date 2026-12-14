import { create } from "zustand";

import type { RowAction } from "@/components/ui/SwipeRow";

interface ActionSheetState {
  open: boolean;
  title: string;
  subtitle?: string;
  actions: RowAction[];
  show: (title: string, actions: RowAction[], subtitle?: string) => void;
  hide: () => void;
}

/** Imperative state behind <AppActionSheet>; content stays set while the sheet animates out. */
export const useActionSheetStore = create<ActionSheetState>((set) => ({
  open: false,
  title: "",
  subtitle: undefined,
  actions: [],
  show: (title, actions, subtitle) => set({ open: true, title, subtitle, actions }),
  hide: () => set({ open: false }),
}));
