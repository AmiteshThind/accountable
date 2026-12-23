import { BASE_URL } from "../ports";
import { today } from "../support/api";
import { expect, test } from "../support/fixtures";
import { bearer } from "../support/people";
import { dataRows } from "../support/ui";

const N = 1000;

/** G6: with about 1,000 records of each kind, the app stays quick. */
test.describe("performance", () => {
  test.describe.configure({ timeout: 240_000 });

  test.beforeAll(async () => {
    test.setTimeout(240_000);
    // Node's own fetch: thousands of requests through Playwright's request context can make its
    // dispose() hang.
    const q = `?today=${today()}`;
    const signedIn = await bearer("jane");
    const post = async (path: string, data: unknown) => {
      const res = await fetch(BASE_URL + path + q, { method: "POST", headers: { ...signedIn, "Content-Type": "application/json" }, body: JSON.stringify(data) });
      if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`);
      return (await res.json()) as { id: number };
    };
    // One at a time: SQLite has a single writer, and parallel writes only queue up.
    const batch = async <T>(count: number, make: (i: number) => Promise<T>) => {
      const out: T[] = [];
      for (let i = 0; i < count; i++) out.push(await make(i));
      return out;
    };
    // beforeAll runs again in a fresh worker after a failure, so only add the records once.
    const existing = (await (await fetch(`${BASE_URL}/api/organizations${q}`, { headers: signedIn })).json()) as { name: string }[];
    if (existing.some((o) => o.name === "Load Org 0")) return;
    const stages = ["new", "qualified", "proposal", "negotiation", "won", "lost"];
    const orgs = await batch(N, (i) => post("/api/organizations", { name: `Load Org ${i}`, industry: "Load testing" }));
    const contacts = await batch(N, (i) => post("/api/contacts", { name: `Load Person ${i}`, status: "lead", organization_id: orgs[i]!.id }));
    const deals = await batch(N, (i) =>
      post("/api/deals", { name: `Load deal ${i}`, organization_id: orgs[i]!.id, contact_id: contacts[i]!.id, stage: stages[i % 6], value: 1000 + i }),
    );
    await batch(N, (i) => post("/api/activities", { type: "note", description: `Load note ${i}`, occurred_at: new Date().toISOString(), deal_id: deals[i]!.id }));
  });

  async function timed(fn: () => Promise<void>): Promise<number> {
    const start = Date.now();
    await fn();
    return Date.now() - start;
  }

  for (const [path, noun, term] of [
    ["/deals", "deals", "Load deal 999"],
    ["/contacts", "contacts", "Load Person 999"],
    ["/organizations", "organizations", "Load Org 999"],
  ] as const) {
    test(`${noun}: the table loads and searches quickly`, async ({ page }) => {
      const load = await timed(async () => {
        await page.goto(path);
        await expect(dataRows(page)).toHaveCount(25);
      });
      expect(load, "load time (ms)").toBeLessThan(3000);
      const search = await timed(async () => {
        await page.getByRole("searchbox").fill(term);
        await expect(dataRows(page)).toHaveCount(1);
        await expect(dataRows(page).first()).toContainText(term);
      });
      expect(search, "search time (ms)").toBeLessThan(1000);
      const sort = await timed(async () => {
        await page.getByRole("searchbox").fill("");
        await page.getByRole("button", { name: /^Name/ }).click();
        await expect(dataRows(page)).toHaveCount(25);
      });
      expect(sort, "sort time (ms)").toBeLessThan(1500);
    });
  }

  test("the pipeline loads and filters quickly", async ({ page }) => {
    const load = await timed(async () => {
      await page.goto("/pipeline");
      await expect(page.getByTestId("deal-card").first()).toBeVisible();
    });
    expect(load, "load time (ms)").toBeLessThan(4000);
    const filter = await timed(async () => {
      await page.getByRole("searchbox").fill("Load deal 998");
      await expect(page.getByTestId("deal-card")).toHaveCount(1);
    });
    expect(filter, "filter time (ms)").toBeLessThan(1500);
  });

  test("the dashboard loads quickly", async ({ page }) => {
    const load = await timed(async () => {
      await page.goto("/");
      await expect(page.getByTestId("kpi-open-pipeline")).not.toHaveText("");
      await expect(page.getByTestId("follow-up").first()).toBeVisible();
    });
    expect(load, "load time (ms)").toBeLessThan(3000);
  });
});
