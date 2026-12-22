import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, type UseFormReturn } from "react-hook-form";
import { z } from "zod";
import { ApiError, errorMessage } from "../../shared/api/client";
import type { Contact } from "../../shared/api/types";
import { emailProblem } from "../../shared/lib/validation";
import { Button } from "../../shared/ui/Button";
import { Dialog, DialogFooter, useDialogClose } from "../../shared/ui/Dialog";
import { FieldRow, FormError, SelectField, TextField } from "../../shared/ui/Field";
import { useToast } from "../../shared/ui/Toast";
import { useOrganizations } from "../organizations/api";
import { useSaveContact } from "./api";

export const contactSchema = z.object({
  name: z.string().trim().min(1, "Name is required.").max(200, "Name must be 200 characters or fewer."),
  email: z
    .string()
    .trim()
    .max(254, "Email must be 254 characters or fewer.")
    .superRefine((value, ctx) => {
      const problem = emailProblem(value);
      if (problem) ctx.addIssue({ code: "custom", message: problem });
    }),
  phone: z.string().trim().max(50, "Phone must be 50 characters or fewer."),
  job_title: z.string().trim().max(200, "Job title must be 200 characters or fewer."),
  organization_id: z.string(),
  status: z.enum(["lead", "qualified", "customer"]),
});

export type ContactValues = z.infer<typeof contactSchema>;

interface ContactFormProps {
  open: boolean;
  onClose: () => void;
  contact?: Contact;
  defaults?: { organization_id?: number };
}

export function ContactForm({ open, onClose, contact, defaults }: ContactFormProps) {
  const form = useForm<ContactValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: contactDefaults(contact, defaults),
  });
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={contact ? "Edit contact" : "Add contact"}
      dirty={form.formState.isDirty}
    >
      <Body form={form} contact={contact} onDone={onClose} />
    </Dialog>
  );
}

function contactDefaults(
  contact: Contact | undefined,
  defaults: ContactFormProps["defaults"],
): ContactValues {
  return {
    name: contact?.name ?? "",
    email: contact?.email ?? "",
    phone: contact?.phone ?? "",
    job_title: contact?.job_title ?? "",
    organization_id: String(contact?.organization_id ?? defaults?.organization_id ?? ""),
    status: contact?.status ?? "lead",
  };
}

function Body({
  form,
  contact,
  onDone,
}: {
  form: UseFormReturn<ContactValues>;
  contact?: Contact | undefined;
  onDone: () => void;
}) {
  const save = useSaveContact();
  const organizations = useOrganizations();
  const toast = useToast();
  const close = useDialogClose();
  const { errors, dirtyFields } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    const all = {
      name: values.name,
      email: values.email || null,
      phone: values.phone || null,
      job_title: values.job_title || null,
      organization_id: values.organization_id ? Number(values.organization_id) : null,
      status: values.status,
    };
    const body = contact
      ? Object.fromEntries(Object.entries(all).filter(([key]) => key in dirtyFields))
      : all;
    try {
      await save.mutateAsync({ ...(contact ? { id: contact.id } : {}), body });
      toast(contact ? "Contact saved" : "Contact added");
      onDone();
    } catch (error) {
      if (error instanceof ApiError) {
        for (const [field, message] of Object.entries(error.fields)) {
          if (field in values) form.setError(field as keyof ContactValues, { message });
        }
      }
      form.setError("root", { message: `Couldn't save the contact. ${errorMessage(error)}` });
    }
  });

  return (
    <form onSubmit={submit} noValidate style={{ display: "contents" }}>
      <TextField label="Name" required error={errors.name?.message} {...form.register("name")} />
      <FieldRow>
        <TextField label="Email" type="email" error={errors.email?.message} {...form.register("email")} />
        <TextField label="Phone" type="tel" error={errors.phone?.message} {...form.register("phone")} />
      </FieldRow>
      <TextField label="Job title" error={errors.job_title?.message} {...form.register("job_title")} />
      <FieldRow>
        <SelectField
          label="Organization"
          error={errors.organization_id?.message}
          {...form.register("organization_id")}
        >
          <option value="">No organization</option>
          {(organizations.data ?? []).map((org) => (
            <option key={org.id} value={org.id}>
              {org.name}
            </option>
          ))}
        </SelectField>
        <SelectField label="Status" error={errors.status?.message} {...form.register("status")}>
          <option value="lead">Lead</option>
          <option value="qualified">Qualified</option>
          <option value="customer">Customer</option>
        </SelectField>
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
