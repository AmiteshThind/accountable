import { useQuery } from "@tanstack/react-query";
import { api } from "../../shared/api/client";
import { useDeleteRecord, useSave } from "../../shared/api/hooks";
import { queryKeys } from "../../shared/api/queryKeys";
import type { Contact, ContactDetail, ContactImpact, ContactStatus } from "../../shared/api/types";
import { describeImpact } from "../../shared/ui/ConfirmDeleteDialog";

export interface ContactInput {
  name?: string;
  email?: string | null;
  phone?: string | null;
  job_title?: string | null;
  organization_id?: number | null;
  status?: ContactStatus;
}

export function useContacts() {
  return useQuery({ queryKey: queryKeys.contacts, queryFn: () => api.get<Contact[]>("/contacts") });
}

export function useContact(id: number) {
  return useQuery({
    queryKey: queryKeys.contact(id),
    queryFn: () => api.get<ContactDetail>(`/contacts/${id}`),
  });
}

export function useSaveContact() {
  return useSave(({ id, body }: { id?: number; body: ContactInput }) =>
    id ? api.patch<Contact>(`/contacts/${id}`, body) : api.post<Contact>("/contacts", body),
  );
}

export function useDeleteContact() {
  return useDeleteRecord("contacts");
}

/** D5 for a contact: "This also deletes 5 activities. 2 deals will stay, with no main contact." */
export async function contactImpact(id: number): Promise<string> {
  const impact = await api.get<ContactImpact>(`/contacts/${id}/delete-impact`);
  const parts = [describeImpact([[impact.activities, "activity", "activities"]])];
  if (impact.deals_unlinked > 0) {
    parts.push(
      impact.deals_unlinked === 1
        ? "Their 1 deal will stay, with no main contact."
        : `Their ${impact.deals_unlinked} deals will stay, with no main contact.`,
    );
  }
  return parts.filter(Boolean).join(" ");
}
