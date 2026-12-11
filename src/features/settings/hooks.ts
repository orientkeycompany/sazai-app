import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { formatApiError } from "@/data/api/httpClient";
import { useSessionStore } from "@/state/sessionStore";
import { showToast } from "@/state/toastStore";

export const settingsKey = (workspaceId: number | null | undefined, name: string) =>
  ["settings", workspaceId ?? 0, name] as const;

/** Workspace-scoped, cached settings query (5 min fresh, no focus refetch). */
export function useSettingsQuery<T>(name: string, fn: () => Promise<T>, enabled = true) {
  const workspaceId = useSessionStore((s) => s.user?.workspace_id);
  return useQuery({
    queryKey: settingsKey(workspaceId, name),
    queryFn: fn,
    enabled,
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
  });
}

/** Writes fresh server data straight into a settings query cache. */
export function useSettingsCache() {
  const queryClient = useQueryClient();
  const workspaceId = useSessionStore((s) => s.user?.workspace_id);
  return <T>(name: string, data: T) =>
    queryClient.setQueryData(settingsKey(workspaceId, name), data);
}

interface SettingsMutationOptions<V, R> {
  mutationFn: (vars: V) => Promise<R>;
  /** Settings query names to refetch after success. */
  invalidate?: string[];
  /** Toast shown on success. */
  success?: string;
  onSuccess?: (result: R, vars: V) => void;
}

/** Mutation that toasts API errors and refreshes the named settings queries. */
export function useSettingsMutation<V = void, R = unknown>({
  mutationFn,
  invalidate = [],
  success,
  onSuccess,
}: SettingsMutationOptions<V, R>) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const workspaceId = useSessionStore((s) => s.user?.workspace_id);

  return useMutation({
    mutationFn,
    onSuccess: (result, vars) => {
      for (const name of invalidate) {
        void queryClient.invalidateQueries({ queryKey: settingsKey(workspaceId, name) });
      }
      if (success) showToast(success, { tone: "success" });
      onSuccess?.(result, vars);
    },
    onError: (error) => showToast(formatApiError(error, t), { tone: "error" }),
  });
}

/** True while the workspace has no active plan (inbox settings need one). */
export function usePlanLocked(): boolean {
  return useSessionStore((s) => Boolean(s.user?.workspace_id) && !s.user?.workspace_subscribed);
}
