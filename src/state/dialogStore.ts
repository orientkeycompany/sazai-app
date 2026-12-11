import { create } from "zustand";

export interface DialogAction {
  label: string;
  tone?: "default" | "danger";
  onPress?: () => void;
}

export interface DialogRequest {
  title: string;
  message?: string;
  actions: DialogAction[];
  cancelLabel: string;
  /** Called with the chosen action index, or -1 for cancel. */
  resolve: (index: number) => void;
}

interface DialogState {
  queue: DialogRequest[];
  push: (request: DialogRequest) => void;
  /** Closes the front dialog and reports the choice. */
  settle: (index: number) => void;
}

export const useDialogStore = create<DialogState>((set, get) => ({
  queue: [],
  push: (request) => set((s) => ({ queue: [...s.queue, request] })),
  settle: (index) => {
    const [front, ...rest] = get().queue;
    if (!front) return;
    set({ queue: rest });
    front.resolve(index);
    if (index >= 0) front.actions[index]?.onPress?.();
  },
}));

/** Opens the app dialog; resolves with the chosen action index, -1 when cancelled. */
export function showDialog(request: Omit<DialogRequest, "resolve">): Promise<number> {
  return new Promise((resolve) => useDialogStore.getState().push({ ...request, resolve }));
}
