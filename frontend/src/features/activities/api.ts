import { useQuery } from "@tanstack/react-query";
import { api } from "../../shared/api/client";
import { useDeleteRecord, useSave } from "../../shared/api/hooks";
import { queryKeys } from "../../shared/api/queryKeys";
import type { Activity } from "../../shared/api/types";

export type ActivityInput = {
  type: "note" | "call" | "email";
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  contact_id?: number;
  deal_id?: number;
};

export function useTimeline(kind: "contact" | "deal", id: number) {
  return useQuery({
    queryKey: queryKeys.timeline(kind, id),
    queryFn: () => api.get<Activity[]>(`/${kind === "contact" ? "contacts" : "deals"}/${id}/timeline`),
  });
}

export function useLogActivity() {
  return useSave((body: ActivityInput) => api.post<Activity>("/activities", body));
}

export function useUpdateActivity() {
  return useSave(
    ({
      id,
      ...body
    }: { id: number } & Partial<Omit<ActivityInput, "contact_id" | "deal_id">> & { done?: boolean }) =>
      api.patch<Activity>(`/activities/${id}`, body),
  );
}

export function useDeleteActivity() {
  return useDeleteRecord("activities");
}
