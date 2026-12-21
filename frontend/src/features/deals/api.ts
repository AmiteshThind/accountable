import { useQuery } from "@tanstack/react-query";
import { api } from "../../shared/api/client";
import { useDeleteRecord, useSave } from "../../shared/api/hooks";
import { queryKeys } from "../../shared/api/queryKeys";
import type { Deal, DealImpact, Stage } from "../../shared/api/types";
import { describeImpact } from "../../shared/ui/ConfirmDeleteDialog";

export interface DealInput {
  name?: string;
  organization_id?: number;
  contact_id?: number | null;
  stage?: Stage;
  value?: number;
  probability?: number | null;
  close_date?: string | null;
}

export function useDeals() {
  return useQuery({ queryKey: queryKeys.deals, queryFn: () => api.get<Deal[]>("/deals") });
}

export function useDeal(id: number) {
  return useQuery({ queryKey: queryKeys.deal(id), queryFn: () => api.get<Deal>(`/deals/${id}`) });
}

export function useSaveDeal() {
  return useSave(({ id, body }: { id?: number; body: DealInput }) =>
    id ? api.patch<Deal>(`/deals/${id}`, body) : api.post<Deal>("/deals", body),
  );
}

export function useDeleteDeal() {
  return useDeleteRecord("deals");
}

export async function dealImpact(id: number): Promise<string> {
  const impact = await api.get<DealImpact>(`/deals/${id}/delete-impact`);
  return describeImpact([[impact.activities, "activity", "activities"]]);
}
