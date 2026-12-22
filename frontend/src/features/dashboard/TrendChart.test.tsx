import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { Dashboard } from "../../shared/api/types";
import { renderWithProviders } from "../../test/render";
import { greetingFor } from "./Greeting";
import { TrendChart } from "./TrendChart";

const data = {
  today: "2026-12-21",
  series: Array.from({ length: 12 }, (_, i) => ({
    month: `2026-${String(i + 1).padStart(2, "0")}`,
    revenue_won: 10_000 * (i + 1),
    won: 2,
    lost: 1,
  })),
  totals_12_months: { revenue_won: 811_900, won: 74, lost: 34 },
} as unknown as Dashboard;

describe("TrendChart", () => {
  it("shows Revenue won by default", () => {
    renderWithProviders(<TrendChart data={data} />);
    expect(screen.getByRole("heading", { name: "Revenue won" })).toBeInTheDocument();
    expect(screen.getByTestId("trend-total")).toHaveTextContent("$811,900");
    expect(screen.getByText("won in the last 12 months")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Revenue won" })).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByRole("list", { name: "Legend" })).not.toBeInTheDocument();
    expect(screen.getByRole("img", { name: /Line chart of revenue won/ })).toBeInTheDocument();
  });

  it("switches the title, total and legend, and remembers the view", async () => {
    const first = renderWithProviders(<TrendChart data={data} />);
    await userEvent.click(screen.getByRole("tab", { name: "Deals won and lost" }));
    expect(screen.getByRole("heading", { name: "Deals won and lost" })).toBeInTheDocument();
    expect(screen.getByTestId("trend-total")).toHaveTextContent("74 won");
    expect(screen.getByText("34 lost")).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Legend" })).toHaveTextContent("WonLost");
    expect(screen.getByRole("img", { name: /Bar chart of deals won and lost/ })).toBeInTheDocument();
    first.unmount();
    renderWithProviders(<TrendChart data={data} />);
    expect(screen.getByRole("heading", { name: "Deals won and lost" })).toBeInTheDocument();
  });

  it("greets by time of day", () => {
    expect(greetingFor(8)).toBe("Good morning");
    expect(greetingFor(13)).toBe("Good afternoon");
    expect(greetingFor(19)).toBe("Good evening");
  });
});
