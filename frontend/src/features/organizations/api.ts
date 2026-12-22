import { useQuery } from "@tanstack/react-query";
import { api } from "../../shared/api/client";
import { useDeleteRecord, useSave } from "../../shared/api/hooks";
import { queryKeys } from "../../shared/api/queryKeys";
import type { Organization, OrganizationDetail, OrganizationImpact } from "../../shared/api/types";
import { describeImpact } from "../../shared/ui/ConfirmDeleteDialog";

export interface OrganizationInput {
  name?: string;
  website?: string | null;
  industry?: string | null;
  notes?: string | null;
}

export function useOrganizations() {
  return useQuery({
    queryKey: queryKeys.organizations,
    queryFn: () => api.get<Organization[]>("/organizations"),
  });
}

export function useOrganization(id: number) {
  return useQuery({
    queryKey: queryKeys.organization(id),
    queryFn: () => api.get<OrganizationDetail>(`/organizations/${id}`),
  });
}

export function useSaveOrganization() {
  return useSave(({ id, body }: { id?: number; body: OrganizationInput }) =>
    id
      ? api.patch<Organization>(`/organizations/${id}`, body)
      : api.post<Organization>("/organizations", body),
  );
}

export function useDeleteOrganization() {
  return useDeleteRecord("organizations");
}

/** D5: "This also deletes 4 contacts, 3 deals and 27 activities." */
export async function organizationImpact(id: number): Promise<string> {
  const impact = await api.get<OrganizationImpact>(`/organizations/${id}/delete-impact`);
  return describeImpact([
    [impact.contacts, "contact"],
    [impact.deals, "deal"],
    [impact.activities, "activity", "activities"],
  ]);
}
