import { DndContext } from "@dnd-kit/core";
import { act, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Deal, Stage } from "../../shared/api/types";
import { makeDeal, renderWithProviders } from "../../test/render";
import { Column, countText, useCollapsed } from "./Column";

function renderColumn(
  stage: Stage,
  deals: Deal[],
  visible = deals,
  extra: Partial<Parameters<typeof Column>[0]> = {},
) {
  return renderWithProviders(
    <DndContext>
      <Column stage={stage} deals={deals} visible={visible} filtered={visible !== deals} {...extra} />
    </DndContext>,
  );
}

const deals = [
  makeDeal({
    id: 1,
    name: "ERP integration",
    stage: "proposal",
    value: 120_000,
    probability: 40,
    expected: 48_000,
  }),
  makeDeal({
    id: 2,
    name: "Loyalty app",
    stage: "proposal",
    value: 38_000,
    probability: 40,
    expected: 15_200,
    late: true,
    close_date: "2026-12-12",
  }),
];

describe("Column", () => {
  it("shows its count, total and expected revenue", () => {
    renderColumn("proposal", deals);
    expect(screen.getByRole("heading", { name: "Proposal" })).toBeInTheDocument();
    expect(screen.getByTestId("column-count")).toHaveTextContent("2");
    expect(screen.getByTestId("column-totals")).toHaveTextContent("$158,000 · $63,200 exp.");
    expect(screen.getByText("40%")).toBeInTheDocument();
  });

  it("reads '1 of 2' while filtered", () => {
    renderColumn("proposal", deals, [deals[0]!]);
    expect(screen.getByTestId("column-count")).toHaveTextContent("1 of 2");
    expect(screen.getAllByTestId("deal-card")).toHaveLength(1);
    expect(countText(3, 14, true)).toBe("3 of 14");
    expect(countText(14, 14, false)).toBe("14");
  });

  it("marks late cards", () => {
    renderColumn("proposal", deals);
    const late = screen.getByRole("button", { name: /Loyalty app.*Late/ });
    expect(late).toHaveTextContent("Late");
    expect(screen.getByRole("button", { name: /ERP integration/ })).not.toHaveTextContent("Late");
  });

  it("offers Add deal on open columns only", async () => {
    const onAdd = vi.fn();
    renderColumn("proposal", deals, deals, { onAdd });
    await userEvent.click(screen.getByRole("button", { name: "Add deal in Proposal" }));
    expect(onAdd).toHaveBeenCalledWith("proposal");
  });

  it("collapses Won to a strip that still shows its count and total", async () => {
    const onToggle = vi.fn();
    const won = [makeDeal({ id: 3, stage: "won", value: 24_000, probability: 100 })];
    const { rerender } = renderColumn("won", won, won, { onToggleCollapse: onToggle });
    expect(screen.queryByRole("button", { name: "Add deal in Won" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Collapse Won" }));
    expect(onToggle).toHaveBeenCalledWith(true);
    rerender(<></>);
    renderColumn("won", won, won, { collapsed: true });
    expect(screen.getByRole("region", { name: /Won, collapsed, 1 deals, \$24,000/ })).toBeInTheDocument();
    expect(screen.queryByTestId("deal-card")).not.toBeInTheDocument();
  });

  it("remembers whether a column is collapsed", () => {
    const first = renderHook(() => useCollapsed("lost"));
    expect(first.result.current[0]).toBe(false);
    act(() => first.result.current[1](true));
    expect(first.result.current[0]).toBe(true);
    const again = renderHook(() => useCollapsed("lost"));
    expect(again.result.current[0]).toBe(true);
  });
});
