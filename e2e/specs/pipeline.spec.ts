import type { Page } from "@playwright/test";
import { addDays, money, today } from "../support/api";
import { drag } from "../support/drag";
import { expect, test } from "../support/fixtures";
import { dataRows, dialog, row, unique } from "../support/ui";

const card = (page: Page, id: number) => page.locator(`[data-deal-id="${id}"]`);
const column = (page: Page, stage: string) => page.getByTestId(`column-${stage}`);
const cardIds = async (page: Page, stage: string) =>
  (await column(page, stage).getByTestId("deal-card").evaluateAll((els) => els.map((e) => Number(e.getAttribute("data-deal-id"))))) as number[];

test.describe("criterion 4: the pipeline", () => {
  test("dragging to another column changes the stage and probability, and the deals list shows both", async ({ page, visit, api }) => {
    const org = (await api.organizations())[3];
    const deal = await api.createDeal(unique("Dragged deal"), org.id, { stage: "new", value: 7000 });
    await visit("/pipeline");
    await expect(card(page, deal.id)).toBeVisible();

    await drag(page, card(page, deal.id), column(page, "proposal").getByTestId("deal-card").first(), "above");
    await expect(column(page, "proposal").locator(`[data-deal-id="${deal.id}"]`)).toBeVisible();
    await expect(card(page, deal.id)).toContainText("40%");
    await expect.poll(async () => (await api.get(`/api/deals/${deal.id}`)).stage).toBe("proposal");
    expect((await api.get(`/api/deals/${deal.id}`)).probability).toBe(40);

    await page.getByRole("link", { name: "Deals" }).click();
    await page.getByRole("searchbox", { name: "Search deals" }).fill(deal.name);
    await expect(row(page, deal.name)).toContainText("Proposal");
    await expect(row(page, deal.name)).toContainText("40%");
  });

  test("a card dropped higher or lower in its own column stays there after a refresh", async ({ page, visit, api }) => {
    const org = (await api.organizations())[4];
    // New cards go to the top, so these three are the top of Qualified, in the order c, b, a.
    const a = await api.createDeal(unique("Order A"), org.id, { stage: "qualified" });
    const b = await api.createDeal(unique("Order B"), org.id, { stage: "qualified" });
    const c = await api.createDeal(unique("Order C"), org.id, { stage: "qualified" });
    await visit("/pipeline");
    expect((await cardIds(page, "qualified")).slice(0, 3)).toEqual([c.id, b.id, a.id]);

    // Move A from third to first.
    await drag(page, card(page, a.id), card(page, c.id), "above");
    await expect.poll(async () => (await cardIds(page, "qualified")).slice(0, 3)).toEqual([a.id, c.id, b.id]);
    const qualifiedOrder = async () =>
      (await api.deals())
        .filter((d) => d.stage === "qualified")
        .sort((x, y) => x.position - y.position)
        .slice(0, 3)
        .map((d) => d.id);
    await expect.poll(qualifiedOrder).toEqual([a.id, c.id, b.id]);
    await page.reload();
    await expect.poll(async () => (await cardIds(page, "qualified")).slice(0, 3)).toEqual([a.id, c.id, b.id]);

    // Move C lower, below B.
    await drag(page, card(page, c.id), card(page, b.id), "below");
    await expect.poll(async () => (await cardIds(page, "qualified")).slice(0, 3)).toEqual([a.id, b.id, c.id]);
    await expect.poll(qualifiedOrder).toEqual([a.id, b.id, c.id]);
    await page.reload();
    await expect.poll(async () => (await cardIds(page, "qualified")).slice(0, 3)).toEqual([a.id, b.id, c.id]);
  });

  test("the totals change as soon as a card moves", async ({ page, visit, api }) => {
    // Wide enough for all six columns, so the board doesn't scroll while dragging to Won.
    await page.setViewportSize({ width: 1920, height: 1080 });
    const org = (await api.organizations())[5];
    const deal = await api.createDeal(unique("Instant deal"), org.id, { stage: "negotiation", value: 50000 });
    await visit("/pipeline");
    const open = (await api.deals()).filter((d) => !["won", "lost"].includes(d.stage));
    const openValue = open.reduce((sum, d) => sum + d.value, 0);
    await expect(page.getByTestId("figure-open-value")).toHaveText(money(openValue));

    // Hold the server's reply back, to show the board doesn't wait for it.
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route("**/api/deals/*/move*", async (route) => {
      await held;
      await route.continue();
    });
    const wonTotals = column(page, "won").getByTestId("column-totals");
    const before = await wonTotals.textContent();
    await drag(page, card(page, deal.id), column(page, "won").getByTestId("deal-card").first(), "above");
    await expect(page.getByTestId("figure-open-value")).toHaveText(money(openValue - 50000), { timeout: 1000 });
    await expect(wonTotals).not.toHaveText(before ?? "", { timeout: 1000 });
    release();
    await expect.poll(async () => (await api.get(`/api/deals/${deal.id}`)).stage).toBe("won");
  });

  test("a deal added in a column starts at that stage", async ({ page, visit, api }) => {
    const org = (await api.organizations())[6];
    const name = unique("Column deal");
    await visit("/pipeline");
    await page.getByRole("button", { name: "Add deal in Negotiation" }).click();
    const add = dialog(page, "Add deal");
    await expect(add.getByLabel(/^Stage/)).toHaveValue("negotiation");
    await add.getByLabel(/^Name/).fill(name);
    await add.getByLabel(/^Organization/).selectOption({ label: org.name });
    await add.getByLabel(/^Value/).fill("3000");
    await add.getByRole("button", { name: "Save" }).click();
    await expect(add).toBeHidden();
    await expect(column(page, "negotiation").getByTestId("deal-card").filter({ hasText: name })).toBeVisible();
    await expect(column(page, "negotiation").getByTestId("deal-card").filter({ hasText: name })).toContainText("70%");
  });

  test("late cards stand out", async ({ page, visit, api }) => {
    const org = (await api.organizations())[7];
    const late = await api.createDeal(unique("Late card"), org.id, { stage: "new", close_date: addDays(today(), -3) });
    await visit("/pipeline");
    await expect(card(page, late.id)).toContainText("Late");
    const count = (await api.deals()).filter((d) => d.late).length;
    await expect(page.getByTestId("figure-late")).toHaveText(String(count));
  });

  test("Won and Lost collapse, and stay collapsed", async ({ page, visit }) => {
    await visit("/pipeline");
    for (const label of ["Won", "Lost"]) {
      await page.getByRole("button", { name: `Collapse ${label}` }).click();
      await expect(page.getByRole("region", { name: new RegExp(`^${label}, collapsed`) })).toBeVisible();
    }
    await page.reload();
    await expect(page.getByRole("region", { name: /^Won, collapsed/ })).toBeVisible();
    for (const label of ["Won", "Lost"]) await page.getByRole("button", { name: `Expand ${label}` }).click();
    await expect(page.getByRole("button", { name: "Collapse Won" })).toBeVisible();
  });

  test("the filter narrows the cards", async ({ page, visit, api }) => {
    const org = (await api.organizations())[8];
    const deal = await api.createDeal(unique("Needle"), org.id, { stage: "qualified" });
    await visit("/pipeline");
    await page.getByRole("searchbox", { name: /Filter deals/ }).fill(deal.name);
    await expect(page.getByTestId("deal-card")).toHaveCount(1);
    const total = (await api.deals()).filter((d) => d.stage === "qualified").length;
    await expect(column(page, "qualified").getByTestId("column-count")).toHaveText(`1 of ${total}`);
    await page.getByRole("searchbox", { name: /Filter deals/ }).press("Escape");
    await expect(column(page, "qualified").getByTestId("column-count")).toHaveText(String(total));
  });

  test("a card can be moved with the keyboard", async ({ page, visit, api }) => {
    const org = (await api.organizations())[9];
    const deal = await api.createDeal(unique("Keyboard deal"), org.id, { stage: "new" });
    await visit("/pipeline");
    const announcement = page.locator('[id^="DndLiveRegion"]');
    await card(page, deal.id).focus();
    await page.keyboard.press("Space");
    await expect(announcement).toContainText(`${deal.name} is over New`);
    await page.keyboard.press("ArrowRight");
    await expect(announcement).toContainText(`${deal.name} is over Qualified`);
    await page.keyboard.press("Space");
    await expect(announcement).toContainText(`${deal.name} dropped in Qualified`);
    await expect.poll(async () => (await api.get(`/api/deals/${deal.id}`)).stage).toBe("qualified");
    await expect(column(page, "qualified").locator(`[data-deal-id="${deal.id}"]`)).toBeVisible();
    // Enter opens the deal.
    await card(page, deal.id).focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(new RegExp(`/deals/${deal.id}$`));
  });

  test("clicking a card opens the deal", async ({ page, visit, api }) => {
    const org = (await api.organizations())[10];
    const deal = await api.createDeal(unique("Clicked deal"), org.id, { stage: "proposal" });
    await visit("/pipeline");
    await card(page, deal.id).click();
    await expect(page.getByRole("heading", { level: 1, name: deal.name })).toBeVisible();
    await expect(dataRows(page)).toHaveCount(0);
  });
});
