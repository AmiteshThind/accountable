import { describe, expect, it } from "vitest";
import { isBoolean, isOneOf, readStored, writeStored } from "./storage";

describe("storage", () => {
  it("remembers and reads back choices", () => {
    expect(readStored("x", false, isBoolean)).toBe(false);
    writeStored("x", true);
    expect(readStored("x", false, isBoolean)).toBe(true);
  });

  it("ignores values that aren't valid", () => {
    window.localStorage.setItem("accountable:view", JSON.stringify("pie"));
    expect(readStored("view", "revenue", isOneOf("revenue", "deals"))).toBe("revenue");
    window.localStorage.setItem("accountable:broken", "{not json");
    expect(readStored("broken", true, isBoolean)).toBe(true);
  });
});
