import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { readTheme } from "../shared/lib/theme";
import { ThemeToggle } from "./ThemeToggle";

const root = document.documentElement;
const toggle = () => screen.getByRole("switch", { name: "Dark mode" });
const icon = () => toggle().querySelector("[data-icon]")?.getAttribute("data-icon");

afterEach(() => root.removeAttribute("data-theme"));

describe("ThemeToggle", () => {
  it("starts off in light mode", () => {
    render(<ThemeToggle />);
    expect(toggle()).not.toBeChecked();
    expect(icon()).toBe("sun");
  });

  it("switches to dark mode and back with a click", async () => {
    render(<ThemeToggle />);
    await userEvent.click(toggle());
    expect(toggle()).toBeChecked();
    expect(icon()).toBe("moon");
    expect(root).toHaveAttribute("data-theme", "dark");
    expect(readTheme()).toBe("dark");

    await userEvent.click(toggle());
    expect(toggle()).not.toBeChecked();
    expect(root).not.toHaveAttribute("data-theme");
    expect(readTheme()).toBe("light");
  });

  it("works with the keyboard", async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);
    await user.tab();
    expect(toggle()).toHaveFocus();
    await user.keyboard(" ");
    expect(toggle()).toBeChecked();
  });

  it("starts on when dark mode was chosen before", () => {
    window.localStorage.setItem("accountable:theme", JSON.stringify("dark"));
    render(<ThemeToggle />);
    expect(toggle()).toBeChecked();
    expect(icon()).toBe("moon");
  });
});
