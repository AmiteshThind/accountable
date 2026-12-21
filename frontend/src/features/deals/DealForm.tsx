import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo } from "react";
import { useForm, type UseFormReturn } from "react-hook-form";
import { z } from "zod";
import { STAGE_LABELS, STAGE_PROBABILITY, STAGES } from "../../domain/stages";
import { ApiError, errorMessage } from "../../shared/api/client";
import type { Contact, Deal, Stage } from "../../shared/api/types";
import { Button } from "../../shared/ui/Button";
import { Dialog, DialogFooter, useDialogClose } from "../../shared/ui/Dialog";
import { FieldRow, FormError, SelectField, TextField } from "../../shared/ui/Field";
import { useToast } from "../../shared/ui/Toast";
import { useContacts } from "../contacts/api";
import { useOrganizations } from "../organizations/api";
import { useSaveDeal } from "./api";

const wholeNumber = (label: string, max: number) =>
  z
    .string()
    .trim()
    .refine((v) => v === "" || /^\d+$/.test(v.replace(/[$,]/g, "")), `${label} must be a whole number.`)
    .refine((v) => v === "" || Number(v.replace(/[$,]/g, "")) <= max, `${label} must be ${max.toLocaleString("en-US")} or less.`);

export const dealSchema = z.object({
  name: z.string().trim().min(1, "Name is required.").max(200, "Name must be 200 characters or fewer."),
  organization_id: z.string().min(1, "Organization is required."),
  contact_id: z.string(),
  stage: z.enum(["new", "qualified", "proposal", "negotiation", "won", "lost"]),
  value: wholeNumber("Value", 1_000_000_000),
  probability: wholeNumber("Probability", 100),
  close_date: z.string(),
});

export type DealValues = z.infer<typeof dealSchema>;

/** R7: the main contact picker only offers the organization's contacts. */
export function contactsForOrganization(contacts: Contact[], organizationId: string): Contact[] {
  if (!organizationId) return [];
  return contacts.filter((c) => String(c.organization_id) === organizationId);
}

interface DealFormProps {
  open: boolean;
  onClose: () => void;
  deal?: Deal;
  defaults?: { organization_id?: number; stage?: Stage };
  onSaved?: (deal: Deal) => void;
}

export function DealForm({ open, onClose, deal, defaults, onSaved }: DealFormProps) {
  const form = useForm<DealValues>({
    resolver: zodResolver(dealSchema),
    defaultValues: {
      name: deal?.name ?? "",
      organization_id: String(deal?.organization_id ?? defaults?.organization_id ?? ""),
      contact_id: deal?.contact_id ? String(deal.contact_id) : "",
      stage: deal?.stage ?? defaults?.stage ?? "new",
      value: deal ? String(deal.value) : "",
      probability: deal?.probability_manual ? String(deal.probability) : "",
      close_date: deal?.close_date ?? "",
    },
  });
  return (
    <Dialog open={open} onClose={onClose} title={deal ? "Edit deal" : "Add deal"} dirty={form.formState.isDirty}>
      <Body
        form={form}
        deal={deal}
        onDone={(saved) => {
          onSaved?.(saved);
          onClose();
        }}
      />
    </Dialog>
  );
}

function Body({ form, deal, onDone }: { form: UseFormReturn<DealValues>; deal?: Deal | undefined; onDone: (deal: Deal) => void }) {
  const save = useSaveDeal();
  const organizations = useOrganizations();
  const contacts = useContacts();
  const toast = useToast();
  const close = useDialogClose();
  const { errors, dirtyFields } = form.formState;
  const organizationId = form.watch("organization_id");
  const contactId = form.watch("contact_id");
  const stage = form.watch("stage");
  const choices = useMemo(() => contactsForOrganization(contacts.data ?? [], organizationId), [contacts.data, organizationId]);

  // Keep a contact that's already the main contact (Decision 8), even if they've moved on.
  const keepCurrent = deal?.contact_id && String(deal.organization_id) === organizationId && !choices.some((c) => c.id === deal.contact_id);

  useEffect(() => {
    if (!contacts.data || !contactId) return;
    const stillValid = choices.some((c) => String(c.id) === contactId) || (keepCurrent && String(deal?.contact_id) === contactId);
    if (!stillValid) form.setValue("contact_id", "", { shouldDirty: true });
  }, [choices, contactId, contacts.data, deal?.contact_id, form, keepCurrent]);

  const submit = form.handleSubmit(async (values) => {
    const number = (v: string) => Number(v.replace(/[$,]/g, ""));
    const all = {
      name: values.name,
      organization_id: Number(values.organization_id),
      contact_id: values.contact_id ? Number(values.contact_id) : null,
      stage: values.stage,
      value: values.value === "" ? 0 : number(values.value),
      probability: values.probability === "" ? null : number(values.probability),
      close_date: values.close_date || null,
    };
    let body: Record<string, unknown>;
    if (deal) {
      body = Object.fromEntries(Object.entries(all).filter(([key]) => key in dirtyFields));
    } else {
      body = { ...all };
      if (body.probability === null) delete body.probability;
    }
    try {
      const saved = await save.mutateAsync({ ...(deal ? { id: deal.id } : {}), body });
      toast(deal ? "Deal saved" : "Deal added");
      onDone(saved);
    } catch (error) {
      if (error instanceof ApiError) {
        for (const [field, message] of Object.entries(error.fields)) {
          if (field in values) form.setError(field as keyof DealValues, { message });
        }
      }
      form.setError("root", { message: `Couldn't save the deal. ${errorMessage(error)}` });
    }
  });

  return (
    <form onSubmit={submit} noValidate style={{ display: "contents" }}>
      <TextField label="Name" required error={errors.name?.message} {...form.register("name")} />
      <FieldRow>
        <SelectField label="Organization" required error={errors.organization_id?.message} {...form.register("organization_id")}>
          <option value="">Choose an organization</option>
          {(organizations.data ?? []).map((org) => (
            <option key={org.id} value={org.id}>
              {org.name}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Main contact"
          disabled={!organizationId}
          hint={organizationId ? (choices.length === 0 && !keepCurrent ? "No contacts at this organization yet." : undefined) : "Choose the organization first."}
          error={errors.contact_id?.message}
          {...form.register("contact_id")}
        >
          <option value="">No main contact</option>
          {keepCurrent && deal?.contact_name && <option value={deal.contact_id ?? ""}>{deal.contact_name}</option>}
          {choices.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </SelectField>
      </FieldRow>
      <FieldRow>
        <SelectField label="Stage" required error={errors.stage?.message} {...form.register("stage")}>
          {STAGES.map((s) => (
            <option key={s} value={s}>
              {STAGE_LABELS[s]}
            </option>
          ))}
        </SelectField>
        <TextField label="Value (US dollars)" inputMode="numeric" placeholder="0" error={errors.value?.message} {...form.register("value")} />
      </FieldRow>
      <FieldRow>
        <TextField
          label="Probability (%)"
          inputMode="numeric"
          placeholder={String(STAGE_PROBABILITY[stage])}
          hint={`Leave blank for the usual ${STAGE_PROBABILITY[stage]}% at ${STAGE_LABELS[stage]}.`}
          error={errors.probability?.message}
          {...form.register("probability")}
        />
        <TextField label="Close date" type="date" error={errors.close_date?.message} {...form.register("close_date")} />
      </FieldRow>
      <FormError message={errors.root?.message ?? null} />
      <DialogFooter>
        <Button onClick={close}>Cancel</Button>
        <Button type="submit" variant="primary" loading={save.isPending}>
          Save
        </Button>
      </DialogFooter>
    </form>
  );
}
