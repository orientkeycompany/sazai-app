import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryKey,
} from "@tanstack/react-query";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";

import type { CursorPage } from "@/data/api/cursor";
import { formatApiError } from "@/data/api/httpClient";
import { useSessionStore } from "@/state/sessionStore";
import { showToast } from "@/state/toastStore";

type Part = string | number | boolean | null | undefined | Record<string, unknown>;

/** Cache key scoped to the active workspace: `[name, workspaceId, ...parts]`. */
export const workspaceKey = (workspaceId: number | null | undefined, name: string, ...parts: Part[]) =>
  [name, workspaceId ?? 0, ...parts] as const;

export function useWorkspaceId(): number | null {
  return useSessionStore((s) => s.user?.workspace_id ?? null);
}

interface QueryOpts {
  enabled?: boolean;
  staleTime?: number;
  refetchInterval?: number;
}

/** Workspace-scoped query; 5 min fresh by default. */
export function useWorkspaceQuery<T>(key: [string, ...Part[]], fn: () => Promise<T>, opts: QueryOpts = {}) {
  const workspaceId = useWorkspaceId();
  const [name, ...parts] = key;
  return useQuery({
    queryKey: workspaceKey(workspaceId, name, ...parts),
    queryFn: fn,
    enabled: Boolean(workspaceId) && (opts.enabled ?? true),
    staleTime: opts.staleTime ?? 5 * 60_000,
    gcTime: 30 * 60_000,
    refetchInterval: opts.refetchInterval,
  });
}

/** Workspace-scoped cursor list; pages flattened by the caller via `pages.flatMap(p => p.items)`. */
export function useWorkspaceInfinite<P extends CursorPage<unknown>>(
  key: [string, ...Part[]],
  fn: (cursor: string | undefined) => Promise<P>,
  opts: QueryOpts = {},
) {
  const workspaceId = useWorkspaceId();
  const [name, ...parts] = key;
  return useInfiniteQuery({
    queryKey: workspaceKey(workspaceId, name, ...parts),
    queryFn: ({ pageParam }) => fn(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: Boolean(workspaceId) && (opts.enabled ?? true),
    staleTime: opts.staleTime ?? 5 * 60_000,
    gcTime: 30 * 60_000,
  });
}

/** Invalidates workspace queries whose key starts with `name`. */
export function useInvalidate() {
  const queryClient = useQueryClient();
  const workspaceId = useWorkspaceId();
  return useCallback(
    (...names: string[]) => {
      for (const name of names) {
        void queryClient.invalidateQueries({ queryKey: [name, workspaceId ?? 0] as QueryKey });
      }
    },
    [queryClient, workspaceId],
  );
}

interface MutationOpts<V, R> {
  mutationFn: (vars: V) => Promise<R>;
  /** Query names to refetch after success. */
  invalidate?: string[];
  success?: string;
  onSuccess?: (result: R, vars: V) => void;
  onError?: (error: unknown) => void;
}

/** Mutation that toasts API errors and refreshes the named workspace queries. */
export function useWorkspaceMutation<V = void, R = unknown>({
  mutationFn,
  invalidate = [],
  success,
  onSuccess,
  onError,
}: MutationOpts<V, R>) {
  const { t } = useTranslation();
  const refresh = useInvalidate();
  return useMutation({
    mutationFn,
    onSuccess: (result, vars) => {
      refresh(...invalidate);
      if (success) showToast(success, { tone: "success" });
      onSuccess?.(result, vars);
    },
    onError: (error) => {
      if (onError) onError(error);
      else showToast(formatApiError(error, t), { tone: "error" });
    },
  });
}
