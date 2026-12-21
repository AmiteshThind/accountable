import { addDays, money, today } from "../support/api";
import { expect, test } from "../support/fixtures";
import { unique, toast } from "../support/ui";

test.describe("criteria 6 and 7: the dashboard", () => {
  test("the figures match the data", async ({ page, visit, api }) => {
    const { key_figures: k, funnel } = await api.dashboard();
    await visit("/");
    await expect(page.getByTestId("kpi-won-this-month")).toHaveText(money(k.won_this_month));
    await expect(page.getByTestId("kpi-open-pipeline")).toHaveText(money(k.open_value));
    await expect(page.getByTestId("kpi-expected")).toHaveText(money(k.expected_revenue));
    await expect(page.getByTestId("kpi-deals-won")).toHaveText(String(k.deals_won_this_month));
    await expect(page.getByTestId("kpi-overdue")).toHaveText(String(k.overdue_follow_ups));
    for (const stage of funnel) {
      await expect(page.getByTestId(`funnel-${stage.stage}`)).toContainText(money(stage.value));
      await expect(page.getByTestId(`funnel-${stage.stage}`)).toContainText(String(stage.count));
    }

    // The board's figures agree with the dashboard's.
    await page.getByRole("link", { name: "Pipeline", exact: true }).click();
    await expect(page.getByTestId("figure-open-value")).toHaveText(money(k.open_value));
    await expect(page.getByTestId("figure-expected")).toHaveText(money(k.expected_revenue));
  });

  test("winning a deal changes them", async ({ page, visit, api }) => {
    const org = (await api.organizations())[0];
    const deal = await api.createDeal(unique("Big win"), org.id, { stage: "negotiation", value: 123000 });
    const before = (await api.dashboard()).key_figures;
    await visit("/");
    await expect(page.getByTestId("kpi-won-this-month")).toHaveText(money(before.won_this_month));

    await page.goto(`/deals/${deal.id}`);
    await page.getByRole("button", { name: "Mark won" }).click();
    await expect(toast(page, "Moved to Won")).toBeVisible();
    await page.getByRole("link", { name: "Dashboard", exact: true }).click();
    await expect(page.getByTestId("kpi-won-this-month")).toHaveText(money(before.won_this_month + 123000));
    await expect(page.getByTestId("kpi-open-pipeline")).toHaveText(money(before.open_value - 123000));
    await expect(page.getByTestId("kpi-deals-won")).toHaveText(String(before.deals_won_this_month + 1));
  });

  test("new and overdue follow-ups land in the right group", async ({ page, visit, api }) => {
    const contact = await api.createContact(unique("Grouping Person"));
    const overdue = unique("Chase the invoice");
    const upcoming = unique("Book the demo");
    const later = unique("Plan next year");
    for (const [description, days] of [
      [overdue, -2],
      [upcoming, 4],
      [later, 30],
    ] as const) {
      await api.post("/api/activities", {
        type: "call",
        description,
        occurred_at: new Date().toISOString(),
        contact_id: contact.id,
        follow_up_date: addDays(today(), days),
      });
    }
    const before = (await api.dashboard()).key_figures.overdue_follow_ups;
    await visit("/");
    await expect(page.getByTestId("overdue-list")).toContainText(overdue);
    await expect(page.getByTestId("upcoming-list")).toContainText(upcoming);
    await expect(page.getByTestId("upcoming-list")).not.toContainText(overdue);
    // Follow-ups more than 14 days away aren't listed yet.
    await expect(page.getByTestId("follow-up").filter({ hasText: later })).toHaveCount(0);
    await expect(page.getByTestId("kpi-overdue")).toHaveText(String(before));
  });

  test("the trend chart switches views", async ({ page, visit }) => {
    await visit("/");
    await expect(page.getByRole("heading", { name: "Revenue won" })).toBeVisible();
    await expect(page.getByRole("img", { name: /Line chart/ })).toBeVisible();
    await page.getByRole("tab", { name: "Deals won and lost" }).click();
    await expect(page.getByRole("heading", { name: "Deals won and lost" })).toBeVisible();
    await expect(page.getByRole("img", { name: /Bar chart/ })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { name: "Deals won and lost" })).toBeVisible();
    await page.getByRole("tab", { name: "Revenue won" }).click();
  });

  test("clicking a funnel stage opens the pipeline", async ({ page, visit }) => {
    await visit("/");
    await page.getByTestId("funnel-proposal").click();
    await expect(page).toHaveURL(/\/pipeline/);
    await expect(page.getByRole("heading", { level: 1, name: "Pipeline" })).toBeVisible();
  });
});
