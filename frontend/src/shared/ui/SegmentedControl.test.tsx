import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { SegmentedControl } from "./SegmentedControl";

function Harness() {
  const [value, setValue] = useState<"a" | "b" | "c">("a");
  return (
    <SegmentedControl
      label="View"
      value={value}
      onChange={setValue}
      options={[
        { value: "a", label: "Alpha", count: 3 },
        { value: "b", label: "Beta" },
        { value: "c", label: "Gamma" },
      ]}
    />
  );
}

const selected = () => screen.getAllByRole("tab").map((t) => t.getAttribute("aria-selected"));

describe("SegmentedControl", () => {
  it("is a tab list that works with the mouse", async () => {
    render(<Harness />);
    expect(screen.getByRole("tablist", { name: "View" })).toBeInTheDocument();
    expect(selected()).toEqual(["true", "false", "false"]);
    await userEvent.click(screen.getByRole("tab", { name: "Beta" }));
    expect(selected()).toEqual(["false", "true", "false"]);
  });

  it("works with the arrow keys", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    screen.getByRole("tab", { name: /Alpha/ }).focus();
    await user.keyboard("{ArrowRight}");
    expect(selected()).toEqual(["false", "true", "false"]);
    expect(screen.getByRole("tab", { name: "Beta" })).toHaveFocus();
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(selected()).toEqual(["false", "false", "true"]);
    await user.keyboard("{Home}");
    expect(selected()).toEqual(["true", "false", "false"]);
    await user.keyboard("{End}");
    expect(selected()).toEqual(["false", "false", "true"]);
    await user.keyboard("x");
    expect(selected()).toEqual(["false", "false", "true"]);
  });

  it("only the chosen tab is in the tab order", () => {
    render(<Harness />);
    expect(screen.getAllByRole("tab").map((t) => t.tabIndex)).toEqual([0, -1, -1]);
  });
});
