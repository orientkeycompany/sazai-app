import { create } from "zustand";

interface ModalLayerState {
  stack: string[];
  push: (id: string) => void;
  remove: (id: string) => void;
}

/** Open native Modals, bottom to top; the last one hosts dialogs and toasts so they never hide behind it. */
export const useModalLayerStore = create<ModalLayerState>((set) => ({
  stack: [],
  push: (id) => set((s) => ({ stack: [...s.stack, id] })),
  remove: (id) => set((s) => ({ stack: s.stack.filter((x) => x !== id) })),
}));
