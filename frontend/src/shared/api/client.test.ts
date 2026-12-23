import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "../../test/render";
import { api, SESSION_CHECK_MESSAGE } from "./client";
import * as session from "./session";

afterEach(() => vi.restoreAllMocks());

describe("requests", () => {
  it("don't sign the person out when Supabase can't be reached to refresh the session", async () => {
    const fetched = mockApi(() => ({ body: [] }));
    vi.spyOn(session, "accessToken").mockRejectedValue(new Error("unreachable"));
    const endSession = vi.spyOn(session, "endSession");
    await expect(api.get("/deals")).rejects.toThrow(SESSION_CHECK_MESSAGE);
    expect(endSession).not.toHaveBeenCalled();
    expect(fetched).not.toHaveBeenCalled();
  });
});
