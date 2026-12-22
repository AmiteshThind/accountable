import { QueryClient } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Providers } from "../../app/providers";
import { queryKeys } from "../../shared/api/queryKeys";
import type { Deal } from "../../shared/api/types";
import { makeDeal, mockApi } from "../../test/render";
import { moveAnnouncement, useMoveDeal } from "./useMoveDeal";

afterEach(() => vi.unstubAllGlobals());

function setup(reply: { status: number; body: unknown }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  const deals = [
    makeDeal({ id: 1, stage: "new", position: 0, value: 10_000, probability: 10 }),
    makeDeal({ id: 2, stage: "proposal", position: 0, value: 20_000, probability: 40 }),
    makeDeal({ id: 3, stage: "proposal", position: 10, value: 30_000, probability: 40 }),
  ];
  client.setQueryData(queryKeys.deals, deals);
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => (release = resolve));
  const fetch = mockApi((url) =>
    url.pathname === "/api/deals/1/move" ? reply : { body: client.getQueryData(queryKeys.deals) },
  );
  const slowFetch = vi.fn(async (...args: Parameters<typeof fetch>) => {
    await gate;
    return fetch(...args);
  });
  vi.stubGlobal("fetch", slowFetch);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <Providers client={client}>{children}</Providers>
  );
  const hook = renderHook(() => useMoveDeal(), { wrapper });
  return { client, hook, release, fetch: slowFetch, deals };
}

describe("useMoveDeal", () => {
  it("moves the card in the cache before the server replies", async () => {
    const { client, hook, release, fetch } = setup({ status: 200, body: {} });
    act(() => hook.result.current.move({ dealId: 1, stage: "proposal", beforeId: 2, afterId: 3 }));
    const moved = client.getQueryData<Deal[]>(queryKeys.deals)!.find((d) => d.id === 1)!;
    expect(moved).toMatchObject({ stage: "proposal", position: 5, probability: 40, expected: 4_000 });
    release();
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    const [url, init] = fetch.mock.calls[0]!;
    expect(String(url)).toContain("/api/deals/1/move");
    expect(JSON.parse(String(init!.body))).toEqual({ stage: "proposal", before_id: 2, after_id: 3 });
  });

  it("puts the card back when the server refuses", async () => {
    const { client, hook, release, deals } = setup({
      status: 422,
      body: { detail: "The board has changed." },
    });
    act(() => hook.result.current.move({ dealId: 1, stage: "won", beforeId: undefined, afterId: undefined }));
    expect(client.getQueryData<Deal[]>(queryKeys.deals)!.find((d) => d.id === 1)!.stage).toBe("won");
    release();
    await waitFor(() =>
      expect(client.getQueryData<Deal[]>(queryKeys.deals)!.find((d) => d.id === 1)!.stage).toBe("new"),
    );
    expect(client.getQueryData<Deal[]>(queryKeys.deals)).toEqual(deals);
    await waitFor(() =>
      expect(document.body).toHaveTextContent("Couldn't move the deal. The board has changed."),
    );
  });

  it("words the screen reader announcement", () => {
    expect(moveAnnouncement("Loyalty app", "proposal", 1, 5)).toBe(
      "Loyalty app is in Proposal, position 2 of 5.",
    );
  });
});
