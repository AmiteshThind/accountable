import { createColumnHelper } from "@tanstack/react-table";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DataTable, pageText } from "./DataTable";

interface Row {
  id: number;
  name: string;
  value: number;
}
const column = createColumnHelper<Row>();
const columns = [
  column.accessor("name", { header: "Name" }),
  column.accessor("value", { header: "Value", meta: { numeric: true } }),
];
const rows = (n: number): Row[] =>
  Array.from({ length: n }, (_, i) => ({
    id: i + 1,
    name: `Deal ${String(i + 1).padStart(3, "0")}`,
    value: (i * 37) % 100,
  }));

function setup(data: Row[], search = "", extra = {}) {
  const onOpen = vi.fn();
  const utils = render(
    <DataTable
      data={data}
      columns={columns}
      search={search}
      noun={["deal", "deals"]}
      onOpen={onOpen}
      rowName={(r) => r.name}
      {...extra}
    />,
  );
  return { onOpen, ...utils };
}

const names = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((r) => within(r).getAllByRole("cell")[0]!.textContent);

describe("DataTable", () => {
  it("filters rows by search across columns", () => {
    setup(
      [
        { id: 1, name: "Acme pilot", value: 5 },
        { id: 2, name: "Other", value: 77 },
      ],
      "ACME",
    );
    expect(names()).toEqual(["Acme pilot"]);
  });

  it("matches numbers too", () => {
    setup(
      [
        { id: 1, name: "A", value: 5 },
        { id: 2, name: "B", value: 77 },
      ],
      "77",
    );
    expect(names()).toEqual(["B"]);
  });

  it("cycles sorting up, down and off", async () => {
    const user = userEvent.setup();
    setup([
      { id: 1, name: "B", value: 1 },
      { id: 2, name: "C", value: 2 },
      { id: 3, name: "A", value: 3 },
    ]);
    const header = screen.getByRole("button", { name: /Name/ });
    expect(names()).toEqual(["B", "C", "A"]);
    await user.click(header);
    expect(names()).toEqual(["A", "B", "C"]);
    expect(screen.getAllByRole("columnheader")[0]).toHaveAttribute("aria-sort", "ascending");
    await user.click(header);
    expect(names()).toEqual(["C", "B", "A"]);
    expect(screen.getAllByRole("columnheader")[0]).toHaveAttribute("aria-sort", "descending");
    await user.click(header);
    expect(names()).toEqual(["B", "C", "A"]);
    expect(screen.getAllByRole("columnheader")[0]).toHaveAttribute("aria-sort", "none");
    await user.click(screen.getByRole("button", { name: /Value/ }));
    expect(names()).toEqual(["B", "C", "A"]);
  });

  it("pages 25 rows at a time with a count", async () => {
    const user = userEvent.setup();
    setup(rows(132));
    expect(screen.getAllByRole("row")).toHaveLength(26);
    expect(screen.getByTestId("page-count")).toHaveTextContent("1–25 of 132");
    await user.click(screen.getByRole("button", { name: /Next/ }));
    expect(screen.getByTestId("page-count")).toHaveTextContent("26–50 of 132");
    expect(screen.getByRole("button", { name: /Previous/ })).toBeEnabled();
    expect(pageText(5, 25, 132)).toBe("126–132 of 132");
    expect(pageText(0, 25, 0)).toBe("0 of 0");
  });

  it("opens a row when clicked, but not from its buttons", async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    const { onOpen } = setup([{ id: 1, name: "Only", value: 1 }], "", { onEdit, onDelete });
    await user.click(screen.getByRole("button", { name: "Edit Only" }));
    expect(onEdit).toHaveBeenCalledWith({ id: 1, name: "Only", value: 1 });
    await user.click(screen.getByRole("button", { name: "Delete Only" }));
    expect(onDelete).toHaveBeenCalled();
    expect(onOpen).not.toHaveBeenCalled();
    await user.click(screen.getByText("Only"));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("shows an empty state with no rows", () => {
    setup([], "", { addAction: <button type="button">Add deal</button> });
    expect(screen.getByText("No deals yet.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add deal" })).toBeInTheDocument();
  });

  it("shows an empty state when nothing matches", () => {
    setup(rows(3), "acme");
    expect(screen.getByText("No deals match 'acme'.")).toBeInTheDocument();
    expect(screen.getByText("Try another search, or add a deal.")).toBeInTheDocument();
  });
});
