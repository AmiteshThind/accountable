import { describe, expect, it } from "vitest";
import { makeDeal } from "../test/render";
import {
  applyMove,
  boardFigures,
  closingThisMonth,
  columns,
  expectedRevenue,
  isLate,
  matchesFilter,
  positionBetween,
  totals,
} from "./deals";
import { isClosed, isOpen, stageColor, stageTextColor } from "./stages";

const TODAY = "2026-12-21";

describe("open and late", () => {
  it("knows open stages", () => {
    expect(isOpen("proposal")).toBe(true);
    expect(isOpen("won")).toBe(false);
    expect(isClosed("lost")).toBe(true);
    expect(stageColor("won")).toBe("var(--stage-won)");
    expect(stageTextColor("new")).toBe("var(--stage-new-text)");
  });

  it("marks open deals past their close date as late", () => {
    expect(isLate({ stage: "proposal", close_date: "2026-12-20" }, TODAY)).toBe(true);
    expect(isLate({ stage: "proposal", close_date: TODAY }, TODAY)).toBe(false);
    expect(isLate({ stage: "won", close_date: "2026-01-01" }, TODAY)).toBe(false);
    expect(isLate({ stage: "new", close_date: null }, TODAY)).toBe(false);
  });
});

describe("figures", () => {
  const deals = [
    makeDeal({ id: 1, stage: "new", value: 10_000, probability: 10, close_date: "2026-12-30" }),
    makeDeal({ id: 2, stage: "proposal", value: 50_000, probability: 40, close_date: "2026-12-01" }),
    makeDeal({ id: 3, stage: "negotiation", value: 20_000, probability: 50, close_date: "2027-01-10" }),
    makeDeal({ id: 4, stage: "won", value: 99_000, probability: 100, close_date: "2026-12-05" }),
  ];

  it("works out expected revenue", () => {
    expect(expectedRevenue(120_000, 40)).toBe(48_000);
  });

  it("totals a column", () => {
    expect(totals(deals.slice(0, 2))).toEqual({ count: 2, value: 60_000, expected: 21_000 });
  });

  it("gives the four board figures over open deals only", () => {
    expect(boardFigures(deals, TODAY)).toEqual({
      open: { count: 3, value: 80_000, expected: 31_000 },
      closingThisMonth: { count: 2, value: 60_000 },
      late: 1,
    });
    expect(closingThisMonth(deals[0]!, TODAY)).toBe(true);
    expect(closingThisMonth(deals[3]!, TODAY)).toBe(false);
  });

  it("updates the totals after a simulated move", () => {
    const moved = deals.map((d) => (d.id === 2 ? applyMove(d, "won", 5, TODAY) : d));
    const figures = boardFigures(moved, TODAY);
    expect(figures.open).toEqual({ count: 2, value: 30_000, expected: 11_000 });
    expect(figures.late).toBe(0);
    expect(totals(columns(moved).won).value).toBe(149_000);
  });
});

describe("moves", () => {
  it("applies the stage rules", () => {
    const deal = makeDeal({
      stage: "proposal",
      probability: 55,
      probability_manual: true,
      close_date: "2027-02-01",
      value: 10_000,
    });
    const won = applyMove(deal, "won", 3, TODAY);
    expect(won).toMatchObject({
      stage: "won",
      probability: 100,
      probability_manual: false,
      close_date: TODAY,
      expected: 10_000,
      position: 3,
      late: false,
    });
    const back = applyMove(won, "negotiation", 1, TODAY);
    expect(back.close_date).toBe(TODAY);
    expect(back.probability).toBe(70);
    const lateMove = applyMove(makeDeal({ close_date: "2026-01-01" }), "proposal", 0, TODAY);
    expect(lateMove.late).toBe(true);
  });

  it("only changes the position within a column", () => {
    const deal = makeDeal({ probability: 33, probability_manual: true });
    expect(applyMove(deal, "new", 7, TODAY)).toEqual({ ...deal, position: 7 });
  });

  it("finds the position between neighbours", () => {
    expect(positionBetween(undefined, undefined)).toBe(0);
    expect(positionBetween(undefined, 10)).toBe(10 - 1024);
    expect(positionBetween(10, undefined)).toBe(10 + 1024);
    expect(positionBetween(1, 2)).toBe(1.5);
  });

  it("groups deals into columns in board order", () => {
    const grouped = columns([
      makeDeal({ id: 1, position: 5 }),
      makeDeal({ id: 2, position: -1 }),
      makeDeal({ id: 3, stage: "lost" }),
    ]);
    expect(grouped.new.map((d) => d.id)).toEqual([2, 1]);
    expect(grouped.lost.map((d) => d.id)).toEqual([3]);
    expect(grouped.won).toEqual([]);
  });
});

describe("filter", () => {
  const deal = makeDeal({
    name: "Cloud migration",
    organization_name: "Northwind Foods",
    contact_name: "Marcus Bell",
  });
  it.each(["cloud", "NORTHWIND", "marcus", "", "  "])("matches %s", (q) =>
    expect(matchesFilter(deal, q)).toBe(true),
  );
  it("doesn't match other text", () => {
    expect(matchesFilter(deal, "acme")).toBe(false);
    expect(matchesFilter(makeDeal({ contact_name: null }), "priya")).toBe(false);
  });
});
