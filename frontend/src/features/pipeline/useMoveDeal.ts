import { useMutation, useQueryClient } from "@tanstack/react-query";
import { applyMove, positionBetween } from "../../domain/deals";
import { STAGE_LABELS } from "../../domain/stages";
import { api, errorMessage } from "../../shared/api/client";
import { refreshAll } from "../../shared/api/hooks";
import { queryKeys } from "../../shared/api/queryKeys";
import type { Deal, Stage } from "../../shared/api/types";
import { todayIso } from "../../shared/lib/format";
import { useToast } from "../../shared/ui/Toast";

export interface Move {
  dealId: number;
  stage: Stage;
  /** The card that ends up just above it, if any. */
  beforeId: number | undefined;
  /** The card that ends up just below it, if any. */
  afterId: number | undefined;
}

/**
 * B4: moves a card at once in the cached deals, so every figure updates before the server
 * replies. If the server refuses, the card goes back and a message says why.
 */
export function useMoveDeal() {
  const client = useQueryClient();
  const toast = useToast();

  const mutation = useMutation({
    mutationFn: (move: Move & { previous: Deal[] | undefined }) =>
      api.post<Deal>(`/deals/${move.dealId}/move`, {
        stage: move.stage,
        before_id: move.beforeId ?? null,
        after_id: move.afterId ?? null,
      }),
    onError: (error, move) => {
      if (move.previous) client.setQueryData(queryKeys.deals, move.previous);
      toast(`Couldn't move the deal. ${errorMessage(error)}`, "error");
    },
    onSettled: () => refreshAll(client),
  });

  const move = (m: Move) => {
    const previous = client.getQueryData<Deal[]>(queryKeys.deals);
    if (previous) {
      const byId = new Map(previous.map((d) => [d.id, d]));
      const deal = byId.get(m.dealId);
      if (deal) {
        const above = m.beforeId !== undefined ? byId.get(m.beforeId)?.position : undefined;
        const below = m.afterId !== undefined ? byId.get(m.afterId)?.position : undefined;
        const position = positionBetween(above, below);
        void client.cancelQueries({ queryKey: queryKeys.deals });
        client.setQueryData<Deal[]>(
          queryKeys.deals,
          previous.map((d) => (d.id === m.dealId ? applyMove(d, m.stage, position, todayIso()) : d)),
        );
      }
    }
    mutation.mutate({ ...m, previous });
  };

  return { move, isPending: mutation.isPending };
}

export function moveAnnouncement(name: string, stage: Stage, index: number, total: number): string {
  return `${name} is in ${STAGE_LABELS[stage]}, position ${index + 1} of ${total}.`;
}
