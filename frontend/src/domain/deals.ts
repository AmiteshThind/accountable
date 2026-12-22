// Deal rules (R1–R4, B3, B9), mirroring the backend so the board can update before it replies.
import type { Deal, Stage } from "../shared/api/types";
import { isClosed, isOpen, STAGE_PROBABILITY, STAGES } from "./stages";

export function expectedRevenue(value: number, probability: number): number {
  return (value * probability) / 100;
}

export function isLate(deal: Pick<Deal, "stage" | "close_date">, today: string): boolean {
  return isOpen(deal.stage) && deal.close_date !== null && deal.close_date < today;
}

export interface Totals {
  count: number;
  value: number;
  expected: number;
}

export function totals(deals: readonly Deal[]): Totals {
  return deals.reduce<Totals>(
    (sum, d) => ({
      count: sum.count + 1,
      value: sum.value + d.value,
      expected: sum.expected + expectedRevenue(d.value, d.probability),
    }),
    { count: 0, value: 0, expected: 0 },
  );
}

export interface BoardFigures {
  open: Totals;
  closingThisMonth: { count: number; value: number };
  late: number;
}

/** B3: the four figures above the board, always over all deals. */
export function boardFigures(deals: readonly Deal[], today: string): BoardFigures {
  const open = deals.filter((d) => isOpen(d.stage));
  const month = today.slice(0, 7);
  const closing = open.filter((d) => d.close_date?.slice(0, 7) === month);
  return {
    open: totals(open),
    closingThisMonth: { count: closing.length, value: closing.reduce((s, d) => s + d.value, 0) },
    late: open.filter((d) => isLate(d, today)).length,
  };
}

/** Deals grouped by stage, each column in board order. */
export function columns(deals: readonly Deal[]): Record<Stage, Deal[]> {
  const out = Object.fromEntries(STAGES.map((s) => [s, [] as Deal[]])) as Record<Stage, Deal[]>;
  for (const deal of deals) out[deal.stage].push(deal);
  for (const stage of STAGES) out[stage].sort((a, b) => a.position - b.position || a.id - b.id);
  return out;
}

/** What a move does to a deal, before the server says so (R1, R4). */
export function applyMove(deal: Deal, stage: Stage, position: number, today: string): Deal {
  if (stage === deal.stage) return { ...deal, position };
  const probability = STAGE_PROBABILITY[stage];
  const moved: Deal = {
    ...deal,
    stage,
    position,
    probability,
    probability_manual: false,
    close_date: isClosed(stage) ? today : deal.close_date,
    expected: expectedRevenue(deal.value, probability),
  };
  moved.late = isLate(moved, today);
  return moved;
}

/** The position halfway between two neighbours, as the server will set it. */
export function positionBetween(above: number | undefined, below: number | undefined): number {
  if (above === undefined && below === undefined) return 0;
  if (above === undefined) return (below as number) - 1024;
  if (below === undefined) return above + 1024;
  return (above + below) / 2;
}

/** B9: does the filter text match the deal's name, organization or main contact? */
export function matchesFilter(deal: Deal, filter: string): boolean {
  const q = filter.trim().toLowerCase();
  if (!q) return true;
  return [deal.name, deal.organization_name, deal.contact_name ?? ""].some((text) =>
    text.toLowerCase().includes(q),
  );
}

export function closingThisMonth(deal: Deal, today: string): boolean {
  return isOpen(deal.stage) && deal.close_date?.slice(0, 7) === today.slice(0, 7);
}
