import { describe, expect, it } from "vitest";
import { followUpState } from "./followups";

const TODAY = "2026-12-21";

describe("follow-ups", () => {
  it("is overdue before today", () => expect(followUpState("2026-12-20", false, TODAY)).toBe("overdue"));
  it("is upcoming today", () => expect(followUpState(TODAY, false, TODAY)).toBe("upcoming"));
  it("is upcoming at 14 days and later after", () => {
    expect(followUpState("2027-01-04", false, TODAY)).toBe("upcoming");
    expect(followUpState("2027-01-05", false, TODAY)).toBe("later");
  });
  it("leaves out done and missing ones", () => {
    expect(followUpState("2026-12-01", true, TODAY)).toBe("done");
    expect(followUpState(null, false, TODAY)).toBeNull();
  });
});
