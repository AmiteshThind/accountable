import { zodResolver } from "@hookform/resolvers/zod";
import { Mail, Phone, StickyNote } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { ApiError, errorMessage } from "../../shared/api/client";
import { toLocalInput } from "../../shared/lib/format";
import { Button } from "../../shared/ui/Button";
import { FormError, TextAreaField, TextField } from "../../shared/ui/Field";
import { useToast } from "../../shared/ui/Toast";
import styles from "./activities.module.css";
import { useLogActivity } from "./api";
import { activitySchema, toUtc, type ActivityValues } from "./schema";

const TYPES = [
  { value: "note", label: "Note", icon: StickyNote },
  { value: "call", label: "Call", icon: Phone },
  { value: "email", label: "Email", icon: Mail },
] as const;

function blank(): ActivityValues {
  return { type: "note", description: "", occurred_at: toLocalInput(new Date()), follow_up_date: "" };
}

/** The "Log activity" box at the top of a timeline (P5). */
export function LogActivityForm({ target }: { target: { contact_id: number } | { deal_id: number } }) {
  const log = useLogActivity();
  const toast = useToast();
  const form = useForm<ActivityValues>({
    resolver: zodResolver(activitySchema),
    defaultValues: blank(),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });
  const type = useWatch({ control: form.control, name: "type" });
  const { errors } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    try {
      await log.mutateAsync({
        ...target,
        type: values.type,
        description: values.description,
        occurred_at: toUtc(values.occurred_at),
        follow_up_date: values.follow_up_date || null,
      });
      form.reset({ ...blank(), type: values.type });
      toast("Activity logged");
    } catch (error) {
      form.setError("root", { message: errorMessage(error) });
      if (error instanceof ApiError && error.fields.description)
        form.setError("description", { message: error.fields.description });
    }
  });

  return (
    <form className={styles.logBox} onSubmit={submit} aria-label="Log activity" noValidate>
      <div className={styles.types} role="group" aria-label="Type">
        {TYPES.map(({ value, label, icon: Icon }) => (
          <button
            key={value}
            type="button"
            className={styles.typeButton}
            aria-pressed={type === value}
            onClick={() => form.setValue("type", value, { shouldDirty: true })}
          >
            <Icon size={14} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
      <TextAreaField
        label="Description"
        placeholder="What happened, or what needs to happen?"
        rows={2}
        error={errors.description?.message}
        {...form.register("description")}
      />
      <div className={styles.logRow}>
        <TextField
          label="When it happened"
          type="datetime-local"
          error={errors.occurred_at?.message}
          {...form.register("occurred_at")}
        />
        <TextField label="Follow-up date (optional)" type="date" {...form.register("follow_up_date")} />
        <Button type="submit" variant="primary" loading={log.isPending}>
          Log activity
        </Button>
      </div>
      <FormError message={errors.root?.message ?? null} />
    </form>
  );
}
