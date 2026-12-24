import { describe, expect, it } from "vitest";
import { toHistory, toRequestBody } from "./messages";
import type { Item } from "./types";

describe("toHistory", () => {
  it("sends only the latest 20 messages", () => {
    const items: Item[] = Array.from({ length: 25 }, (_, id) => ({ id, kind: "question", text: `${id}` }));
    const history = toHistory(items);
    expect(history).toHaveLength(20);
    expect(history.at(-1)?.text).toBe("24");
  });
});

describe("toRequestBody", () => {
  it("turns the person's local time into UTC, and no time into now", () => {
    const local = "2026-12-20T15:00:00";
    expect(toRequestBody({ occurred_at: local }).occurred_at).toBe(new Date(local).toISOString());
    const now = new Date("2026-12-21T10:00:00Z");
    expect(toRequestBody({ occurred_at: null }, now).occurred_at).toBe("2026-12-21T10:00:00.000Z");
    expect(toRequestBody({ stage: "won" })).toEqual({ stage: "won" });
  });
});
