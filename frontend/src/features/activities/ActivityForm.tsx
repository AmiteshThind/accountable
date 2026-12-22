import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { errorMessage } from "../../shared/api/client";
import type { Activity } from "../../shared/api/types";
import { toLocalInput } from "../../shared/lib/format";
import { Button } from "../../shared/ui/Button";
import { Dialog, DialogFooter, useDialogClose } from "../../shared/ui/Dialog";
import { FieldRow, FormError, SelectField, TextAreaField, TextField } from "../../shared/ui/Field";
import { useToast } from "../../shared/ui/Toast";
import { useUpdateActivity } from "./api";
import { activitySchema, toUtc, type ActivityValues } from "./schema";

interface ActivityFormProps {
  activity: Activity;
  open: boolean;
  onClose: () => void;
}

/** Edits a logged activity. Stage changes never get here (Decision 6). */
export function ActivityForm({ activity, open, onClose }: ActivityFormProps) {
  const form = useForm<ActivityValues>({
    resolver: zodResolver(activitySchema),
    defaultValues: {
      type: activity.type === "stage_change" ? "note" : activity.type,
      description: activity.description,
      occurred_at: toLocalInput(new Date(activity.occurred_at)),
      follow_up_date: activity.follow_up_date ?? "",
    },
  });
  return (
    <Dialog open={open} onClose={onClose} title="Edit activity" dirty={form.formState.isDirty}>
      <ActivityFormBody activity={activity} form={form} onSaved={onClose} />
    </Dialog>
  );
}

function ActivityFormBody({
  activity,
  form,
  onSaved,
}: {
  activity: Activity;
  form: ReturnType<typeof useForm<ActivityValues>>;
  onSaved: () => void;
}) {
  const update = useUpdateActivity();
  const toast = useToast();
  const close = useDialogClose();
  const { errors } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    try {
      await update.mutateAsync({
        id: activity.id,
        type: values.type,
        description: values.description,
        occurred_at: toUtc(values.occurred_at),
        follow_up_date: values.follow_up_date || null,
      });
      toast("Activity saved");
      onSaved();
    } catch (error) {
      form.setError("root", { message: errorMessage(error) });
    }
  });

  return (
    <form onSubmit={submit} noValidate style={{ display: "contents" }}>
      <SelectField label="Type" {...form.register("type")}>
        <option value="note">Note</option>
        <option value="call">Call</option>
        <option value="email">Email</option>
      </SelectField>
      <TextAreaField
        label="Description"
        required
        error={errors.description?.message}
        {...form.register("description")}
      />
      <FieldRow>
        <TextField
          label="When it happened"
          type="datetime-local"
          required
          error={errors.occurred_at?.message}
          {...form.register("occurred_at")}
        />
        <TextField label="Follow-up date" type="date" {...form.register("follow_up_date")} />
      </FieldRow>
      <FormError message={errors.root?.message ?? null} />
      <DialogFooter>
        <Button onClick={close}>Cancel</Button>
        <Button type="submit" variant="primary" loading={update.isPending}>
          Save
        </Button>
      </DialogFooter>
    </form>
  );
}
