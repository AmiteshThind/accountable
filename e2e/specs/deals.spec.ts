import { addDays, money, today } from "../support/api";
import { expect, test } from "../support/fixtures";
import { confirmDialog, dataRows, dialog, row, unique, usDate, toast } from "../support/ui";

test.describe("criteria 2 and 3: deals", () => {
  test("add, search, sort, edit and delete", async ({ page, visit, api }) => {
    const org = (await api.organizations())[1];
    const name = unique("Quantum widget");
    await visit("/deals");

    await page.getByRole("button", { name: "Add deal" }).first().click();
    const add = dialog(page, "Add deal");
    await add.getByLabel(/^Name/).fill(name);
    await add.getByLabel(/^Organization/).selectOption({ label: org.name });
    await add.getByLabel(/^Value/).fill("9,999,999");
    await add.getByRole("button", { name: "Save" }).click();
    await expect(add).toBeHidden();
    await expect(toast(page, "Deal added")).toBeVisible();

    await page.getByRole("searchbox", { name: "Search deals" }).fill("quantum");
    await expect(dataRows(page)).toHaveCount(1);
    await expect(row(page, name)).toContainText(org.name);
    await expect(row(page, name)).toContainText("New");
    await expect(row(page, name)).toContainText("10%");
    await page.getByRole("searchbox", { name: "Search deals" }).fill("");

    // Sorting by value, highest first, puts the new deal on top.
    const value = page.getByRole("button", { name: /^Value/ });
    await value.click();
    await value.click();
    await expect(dataRows(page).first()).toContainText(name);
    await expect(dataRows(page).first()).toContainText("$9,999,999");

    await page.getByRole("button", { name: `Edit ${name}` }).click();
    const edit = dialog(page, "Edit deal");
    await edit.getByLabel(/^Value/).fill("12000");
    await edit.getByLabel(/^Probability/).fill("35");
    await edit.getByRole("button", { name: "Save" }).click();
    await expect(edit).toBeHidden();
    await page.getByRole("searchbox", { name: "Search deals" }).fill(name);
    await expect(row(page, name)).toContainText("$12,000");
    await expect(row(page, name)).toContainText("35%");
    await expect(row(page, name)).toContainText("$4,200");

    await page.getByRole("button", { name: `Delete ${name}` }).click();
    await confirmDialog(page).getByRole("button", { name: "Delete" }).click();
    await expect(toast(page, "Deal deleted")).toBeVisible();
    await expect(dataRows(page)).toHaveCount(0);
  });

  test("late deals show the Late badge", async ({ page, visit, api }) => {
    const org = (await api.organizations())[0];
    const late = await api.createDeal(unique("Overdue rollout"), org.id, { stage: "proposal", close_date: addDays(today(), -2) });
    const onTime = await api.createDeal(unique("Timely rollout"), org.id, { stage: "proposal", close_date: addDays(today(), 5) });
    await visit("/deals");
    await page.getByRole("searchbox", { name: "Search deals" }).fill("rollout");
    await expect(row(page, late.name)).toContainText("Late");
    await expect(row(page, onTime.name)).not.toContainText("Late");
  });

  test("the stage stepper updates the probability, close date and timeline", async ({ page, visit, api }) => {
    const org = (await api.organizations())[2];
    const deal = await api.createDeal(unique("Stepper deal"), org.id, { value: 20000, close_date: addDays(today(), 30) });
    await visit(`/deals/${deal.id}`);
    await expect(page.getByTestId("deal-probability")).toHaveText("10%");

    await page.getByRole("navigation", { name: "Stage" }).getByRole("button", { name: "Negotiation" }).click();
    await expect(toast(page, "Moved to Negotiation")).toBeVisible();
    await expect(page.getByTestId("deal-probability")).toHaveText("70%");
    await expect(page.getByTestId("timeline-entry").first()).toContainText("Moved from New to Negotiation");

    await page.getByRole("button", { name: "Mark won" }).click();
    await expect(page.getByTestId("deal-probability")).toHaveText("100%");
    await expect(page.getByTestId("deal-close-date")).toHaveText(usDate(today()));
    await expect(page.getByTestId("timeline-entry").first()).toContainText("Moved from Negotiation to Won");
    await expect(page.getByRole("navigation", { name: "Stage" }).getByRole("button", { name: "Won" })).toHaveAttribute("aria-current", "step");

    const saved = await api.get(`/api/deals/${deal.id}`);
    expect(saved).toMatchObject({ stage: "won", probability: 100, close_date: today() });
    expect(money(saved.expected)).toBe("$20,000");
  });
});
