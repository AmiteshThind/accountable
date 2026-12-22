import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, type UseFormReturn } from "react-hook-form";
import { z } from "zod";
import { ApiError, errorMessage } from "../../shared/api/client";
import type { Organization } from "../../shared/api/types";
import { websiteProblem } from "../../shared/lib/validation";
import { Button } from "../../shared/ui/Button";
import { Dialog, DialogFooter, useDialogClose } from "../../shared/ui/Dialog";
import { FormError, TextAreaField, TextField } from "../../shared/ui/Field";
import { useToast } from "../../shared/ui/Toast";
import { useSaveOrganization } from "./api";

export const organizationSchema = z.object({
  name: z.string().trim().min(1, "Name is required.").max(200, "Name must be 200 characters or fewer."),
  website: z
    .string()
    .trim()
    .max(2048, "Website must be 2048 characters or fewer.")
    .superRefine((value, ctx) => {
      const problem = websiteProblem(value);
      if (problem) ctx.addIssue({ code: "custom", message: problem });
    }),
  industry: z.string().trim().max(100, "Industry must be 100 characters or fewer."),
  notes: z.string().max(5000, "Notes must be 5000 characters or fewer."),
});

export type OrganizationValues = z.infer<typeof organizationSchema>;

interface OrganizationFormProps {
  open: boolean;
  onClose: () => void;
  organization?: Organization;
  onSaved?: (organization: Organization) => void;
}

export function OrganizationForm({ open, onClose, organization, onSaved }: OrganizationFormProps) {
  const form = useForm<OrganizationValues>({
    resolver: zodResolver(organizationSchema),
    defaultValues: {
      name: organization?.name ?? "",
      website: organization?.website ?? "",
      industry: organization?.industry ?? "",
      notes: organization?.notes ?? "",
    },
  });
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={organization ? "Edit organization" : "Add organization"}
      dirty={form.formState.isDirty}
    >
      <Body
        form={form}
        organization={organization}
        onDone={(saved) => {
          onSaved?.(saved);
          onClose();
        }}
      />
    </Dialog>
  );
}

function Body({
  form,
  organization,
  onDone,
}: {
  form: UseFormReturn<OrganizationValues>;
  organization?: Organization | undefined;
  onDone: (saved: Organization) => void;
}) {
  const save = useSaveOrganization();
  const toast = useToast();
  const close = useDialogClose();
  const { errors, dirtyFields } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    const all = {
      name: values.name,
      website: values.website || null,
      industry: values.industry || null,
      notes: values.notes || null,
    };
    const body = organization
      ? Object.fromEntries(Object.entries(all).filter(([key]) => key in dirtyFields))
      : all;
    try {
      const saved = await save.mutateAsync({ ...(organization ? { id: organization.id } : {}), body });
      toast(organization ? "Organization saved" : "Organization added");
      onDone(saved);
    } catch (error) {
      if (error instanceof ApiError) {
        for (const [field, message] of Object.entries(error.fields)) {
          if (field in values) form.setError(field as keyof OrganizationValues, { message });
        }
      }
      form.setError("root", { message: `Couldn't save the organization. ${errorMessage(error)}` });
    }
  });

  return (
    <form onSubmit={submit} noValidate style={{ display: "contents" }}>
      <TextField label="Name" required error={errors.name?.message} {...form.register("name")} />
      <TextField
        label="Website"
        placeholder="example.com"
        error={errors.website?.message}
        {...form.register("website")}
      />
      <TextField label="Industry" error={errors.industry?.message} {...form.register("industry")} />
      <TextAreaField label="Notes" error={errors.notes?.message} {...form.register("notes")} />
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
