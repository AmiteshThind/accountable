import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { api } from "./client";

/** Lists use cached queries that refresh after any change, so every screen stays in step. */
export function refreshAll(client: QueryClient): Promise<void> {
  return client.invalidateQueries();
}

export function useSave<TArgs, TResult>(fn: (args: TArgs) => Promise<TResult>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => refreshAll(client),
  });
}

type RecordKind = "organizations" | "contacts" | "deals" | "activities";
const SINGULAR: Record<RecordKind, string> = {
  organizations: "organization",
  contacts: "contact",
  deals: "deal",
  activities: "activity",
};

function belongsTo(key: readonly unknown[], kind: RecordKind, id: number): boolean {
  if (key[0] === kind && key[1] === id) return true;
  if (key[0] === "timeline" && key[1] === SINGULAR[kind] && key[2] === id) return true;
  return key[0] === "impact" && key[1] === SINGULAR[kind] && key[2] === id;
}

/**
 * Deletes a record. Nothing asks the server for it again: its own queries are left out of the
 * refresh, and dropped from the cache once no screen shows them. `then` runs first (to leave the
 * record's page, for example).
 */
export function useDeleteRecord(kind: RecordKind) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, then }: { id: number; then?: () => void }) => {
      await api.delete(`/${kind}/${id}`);
      const own = (key: readonly unknown[]) => belongsTo(key, kind, id);
      await client.cancelQueries({ predicate: (q) => own(q.queryKey) });
      then?.();
      await client.invalidateQueries({ predicate: (q) => !own(q.queryKey) });
      setTimeout(
        () => client.removeQueries({ predicate: (q) => own(q.queryKey) && q.getObserversCount() === 0 }),
        0,
      );
    },
  });
}
