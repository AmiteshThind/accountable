import { expect, test } from "../support/fixtures";

test.describe("criterion 1: it starts with sample data everywhere", () => {
  test("opens on the dashboard", async ({ page, visit }) => {
    await visit("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Good (morning|afternoon|evening)/);
    await expect(page.getByTestId("kpi-open-pipeline")).not.toHaveText("$0");
    await expect(page.getByTestId("follow-up").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Recent activity" })).toBeVisible();
  });

  for (const [path, heading] of [
    ["/pipeline", "Pipeline"],
    ["/deals", "Deals"],
    ["/contacts", "Contacts"],
    ["/organizations", "Organizations"],
  ] as const) {
    test(`${heading} shows sample data`, async ({ page, visit }) => {
      await visit(path);
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
      if (path === "/pipeline") await expect(page.getByTestId("deal-card").first()).toBeVisible();
      else expect(await page.getByRole("row").count()).toBeGreaterThan(10);
    });
  }

  test("record pages and the not-found page work", async ({ page, visit, api }) => {
    const [org] = await api.organizations();
    await visit(`/organizations/${org.id}`);
    await expect(page.getByRole("heading", { level: 1, name: org.name })).toBeVisible();
    const [contact] = await api.contacts();
    await visit(`/contacts/${contact.id}`);
    await expect(page.getByRole("heading", { level: 1, name: contact.name })).toBeVisible();
    const [deal] = await api.deals();
    await visit(`/deals/${deal.id}`);
    await expect(page.getByRole("heading", { level: 1, name: deal.name })).toBeVisible();
  });

  test("an unknown address shows Not found", async ({ page, visit }) => {
    await visit("/nowhere");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Not found");
    await expect(page.getByRole("link", { name: "Go to the dashboard", exact: true })).toBeVisible();
  });
});
