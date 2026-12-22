// Money, dates and times in US format, in the computer's local time zone (G5).
import { addDays, differenceInCalendarDays, format, formatDistanceStrict, isValid, parseISO } from "date-fns";

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

/** $12,500 — whole dollars, never cents. */
export function formatMoney(value: number): string {
  return money.format(Math.round(value));
}

/** Shortened amounts for chart axes: $0, $950, $25k, $1.2M. */
export function formatMoneyShort(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1_000_000) return `${sign}$${trim(abs / 1_000_000)}M`;
  if (abs >= 1_000) return `${sign}$${trim(abs / 1_000)}k`;
  return `${sign}$${Math.round(abs)}`;
}

function trim(n: number): string {
  return n >= 100 ? Math.round(n).toString() : n.toFixed(1).replace(/\.0$/, "");
}

export function formatPercent(value: number): string {
  return `${Math.round(value)}%`;
}

/** A plain date (YYYY-MM-DD) as a local date, with no time zone shift. */
export function parseDate(value: string): Date {
  return parseISO(value);
}

/** Dec 21, 2026 */
export function formatDate(value: string | null | undefined): string {
  if (!value) return "";
  const date = parseISO(value);
  return isValid(date) ? format(date, "MMM d, yyyy") : "";
}

/** Dec 21 — for cards and lists where the year is clear. */
export function formatShortDate(value: string | null | undefined, today: Date = new Date()): string {
  if (!value) return "";
  const date = parseISO(value);
  if (!isValid(date)) return "";
  return date.getFullYear() === today.getFullYear() ? format(date, "MMM d") : format(date, "MMM d, yyyy");
}

/** Dec 21 within about ten months of today, otherwise Dec 21, 2027: for tight spaces like cards. */
export function formatCompactDate(value: string | null | undefined, today: Date = new Date()): string {
  if (!value) return "";
  const date = parseISO(value);
  if (!isValid(date)) return "";
  return Math.abs(differenceInCalendarDays(date, today)) <= 300
    ? format(date, "MMM d")
    : format(date, "MMM d, yyyy");
}

/** "Today", "Tomorrow", "Yesterday" or the short date. */
export function formatDueDate(value: string, today: Date = new Date()): string {
  const days = differenceInCalendarDays(parseISO(value), today);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "Yesterday";
  return formatShortDate(value, today);
}

/** A UTC timestamp from the API, shown in local time: Dec 21, 2026, 3:04 PM */
export function formatDateTime(value: string): string {
  return format(new Date(value), "MMM d, yyyy, h:mm a");
}

/** "Just now", "12 min ago", "2 hours ago", "Yesterday", "3 days ago", or the date. */
export function formatRelative(value: string, now: Date = new Date()): string {
  const then = new Date(value);
  const seconds = (now.getTime() - then.getTime()) / 1000;
  if (seconds < 0) return formatDateTime(value);
  if (seconds < 60) return "Just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86_400) {
    const hours = Math.floor(seconds / 3600);
    return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
  }
  const days = differenceInCalendarDays(now, then);
  if (days <= 1) return "Yesterday";
  if (days < 7) return `${formatDistanceStrict(then, now, { unit: "day", roundingMethod: "floor" })} ago`;
  return formatShortDate(format(then, "yyyy-MM-dd"), now);
}

/** Today's local date as YYYY-MM-DD, as the API expects it. */
export function todayIso(now: Date = new Date()): string {
  return format(now, "yyyy-MM-dd");
}

export function isoDate(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

export function addDaysIso(value: string, days: number): string {
  return isoDate(addDays(parseISO(value), days));
}

/** A datetime-local input's value (local time) for a moment. */
export function toLocalInput(date: Date): string {
  return format(date, "yyyy-MM-dd'T'HH:mm");
}

/** "Jan", or "Jan 27" at the turn of the year, for chart axes. */
export function formatMonthTick(month: string, index: number): string {
  const date = parseISO(`${month}-01`);
  if (index === 0 || date.getMonth() === 0) return format(date, "MMM ''yy");
  return format(date, "MMM");
}

export function formatMonthLong(month: string): string {
  return format(parseISO(`${month}-01`), "MMMM yyyy");
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;
}
