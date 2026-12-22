import { z } from "zod";

export const MAX_TEXT = 5000;

export const activitySchema = z.object({
  type: z.enum(["note", "call", "email"]),
  description: z
    .string()
    .trim()
    .min(1, "Description is required.")
    .max(MAX_TEXT, `Description must be ${MAX_TEXT} characters or fewer.`),
  occurred_at: z
    .string()
    .min(1, "When it happened is required.")
    .refine((v) => !Number.isNaN(new Date(v).getTime()), "Enter a valid date and time."),
  follow_up_date: z.string(),
});

export type ActivityValues = z.infer<typeof activitySchema>;

/** A datetime-local value (local time) as a UTC timestamp for the API. */
export function toUtc(local: string): string {
  return new Date(local).toISOString();
}
