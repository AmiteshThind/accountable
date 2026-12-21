// Overdue and upcoming follow-ups (Decision 7).
import { addDaysIso } from "../shared/lib/format";

export const UPCOMING_DAYS = 14;

export type FollowUpState = "overdue" | "upcoming" | "later" | "done" | null;

export function followUpState(followUpDate: string | null, done: boolean, today: string): FollowUpState {
  if (!followUpDate) return null;
  if (done) return "done";
  if (followUpDate < today) return "overdue";
  if (followUpDate <= addDaysIso(today, UPCOMING_DAYS)) return "upcoming";
  return "later";
}
