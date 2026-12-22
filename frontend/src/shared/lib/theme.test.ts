import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { applyTheme, readTheme, saveTheme, useTheme } from "./theme";

const root = document.documentElement;

afterEach(() => {
  root.removeAttribute("data-theme");
  vi.restoreAllMocks();
});

describe("theme", () => {
  it("reads light when nothing is stored", () => {
    expect(readTheme()).toBe("light");
  });

  it("reads dark when dark is stored", () => {
    window.localStorage.setItem("accountable:theme", JSON.stringify("dark"));
    expect(readTheme()).toBe("dark");
  });

  it("falls back to light for anything else", () => {
    window.localStorage.setItem("accountable:theme", JSON.stringify("sepia"));
    expect(readTheme()).toBe("light");
    window.localStorage.setItem("accountable:theme", "{broken");
    expect(readTheme()).toBe("light");
  });

  it("falls back to light when storage can't be read", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(readTheme()).toBe("light");
  });

  it("marks the page as dark, and clears the mark for light", () => {
    applyTheme("dark");
    expect(root).toHaveAttribute("data-theme", "dark");
    applyTheme("light");
    expect(root).not.toHaveAttribute("data-theme");
  });

  it("saves the choice and applies it", () => {
    saveTheme("dark");
    expect(readTheme()).toBe("dark");
    expect(root).toHaveAttribute("data-theme", "dark");
  });

  it("gives components the mode and a way to change it", () => {
    const { result } = renderHook(() => useTheme());
    expect(result.current[0]).toBe("light");
    act(() => result.current[1]("dark"));
    expect(result.current[0]).toBe("dark");
    expect(readTheme()).toBe("dark");
    expect(root).toHaveAttribute("data-theme", "dark");
  });
});
