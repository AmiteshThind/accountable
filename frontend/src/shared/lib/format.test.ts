import { describe, expect, it } from "vitest";
import {
  addDaysIso,
  formatCompactDate,
  formatDate,
  formatDueDate,
  formatMoney,
  formatMoneyShort,
  formatMonthLong,
  formatMonthTick,
  formatPercent,
  formatRelative,
  formatShortDate,
  plural,
  todayIso,
  toLocalInput,
} from "./format";

const TODAY = new Date(2026, 11, 21, 15, 0); // Dec 21, 2026, 3 PM local

describe("money", () => {
  it("shows whole US dollars with no cents", () => {
    expect(formatMoney(12500)).toBe("$12,500");
    expect(formatMoney(0)).toBe("$0");
    expect(formatMoney(23333.1)).toBe("$23,333");
    expect(formatMoney(1_326_000)).toBe("$1,326,000");
  });

  it("shortens axis amounts", () => {
    expect(formatMoneyShort(0)).toBe("$0");
    expect(formatMoneyShort(950)).toBe("$950");
    expect(formatMoneyShort(25_000)).toBe("$25k");
    expect(formatMoneyShort(2_500)).toBe("$2.5k");
    expect(formatMoneyShort(240_000)).toBe("$240k");
    expect(formatMoneyShort(1_200_000)).toBe("$1.2M");
    expect(formatMoneyShort(-5_000)).toBe("-$5k");
  });

  it("shows percentages", () => {
    expect(formatPercent(40)).toBe("40%");
  });
});

describe("dates", () => {
  it("uses US format", () => {
    expect(formatDate("2026-12-21")).toBe("Dec 21, 2026");
    expect(formatDate(null)).toBe("");
    expect(formatDate("nonsense")).toBe("");
  });

  it("drops the year in short dates when it's this year", () => {
    expect(formatShortDate("2026-03-03", TODAY)).toBe("Mar 3");
    expect(formatShortDate("2027-01-04", TODAY)).toBe("Jan 4, 2027");
    expect(formatShortDate("", TODAY)).toBe("");
    expect(formatShortDate("bad", TODAY)).toBe("");
  });

  it("keeps compact dates short when they're near", () => {
    expect(formatCompactDate("2027-02-18", TODAY)).toBe("Feb 18");
    expect(formatCompactDate("2028-02-18", TODAY)).toBe("Feb 18, 2028");
    expect(formatCompactDate(null, TODAY)).toBe("");
    expect(formatCompactDate("bad", TODAY)).toBe("");
  });

  it("says Today, Tomorrow and Yesterday", () => {
    expect(formatDueDate("2026-12-21", TODAY)).toBe("Today");
    expect(formatDueDate("2026-12-22", TODAY)).toBe("Tomorrow");
    expect(formatDueDate("2026-12-20", TODAY)).toBe("Yesterday");
    expect(formatDueDate("2026-12-28", TODAY)).toBe("Dec 28");
  });

  it("gives relative times", () => {
    const ago = (ms: number) => new Date(TODAY.getTime() - ms).toISOString();
    expect(formatRelative(ago(10_000), TODAY)).toBe("Just now");
    expect(formatRelative(ago(12 * 60_000), TODAY)).toBe("12 min ago");
    expect(formatRelative(ago(60 * 60_000), TODAY)).toBe("1 hour ago");
    expect(formatRelative(ago(2 * 3600_000), TODAY)).toBe("2 hours ago");
    expect(formatRelative(ago(26 * 3600_000), TODAY)).toBe("Yesterday");
    expect(formatRelative(ago(3 * 86_400_000), TODAY)).toBe("3 days ago");
    expect(formatRelative(ago(30 * 86_400_000), TODAY)).toBe("Nov 21");
    expect(formatRelative(new Date(TODAY.getTime() + 3600_000).toISOString(), TODAY)).toMatch(/Dec 21, 2026/);
  });

  it("gives local dates for the API and inputs", () => {
    expect(todayIso(TODAY)).toBe("2026-12-21");
    expect(addDaysIso("2026-12-21", 14)).toBe("2027-01-04");
    expect(toLocalInput(TODAY)).toBe("2026-12-21T15:00");
  });

  it("labels chart months, with the year at the turn", () => {
    expect(formatMonthTick("2026-01", 0)).toBe("Jan '26");
    expect(formatMonthTick("2026-02", 1)).toBe("Feb");
    expect(formatMonthTick("2027-01", 5)).toBe("Jan '27");
    expect(formatMonthLong("2026-12")).toBe("December 2026");
  });
});

describe("plural", () => {
  it("counts", () => {
    expect(plural(1, "deal")).toBe("1 deal");
    expect(plural(38, "deal")).toBe("38 deals");
    expect(plural(2, "activity", "activities")).toBe("2 activities");
    expect(plural(1200, "deal")).toBe("1,200 deals");
  });
});
