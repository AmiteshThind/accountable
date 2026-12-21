import { expect, test } from "../support/fixtures";
import { confirmDialog, dataRows, dialog, row, unique, toast } from "../support/ui";

test.describe("criterion 2: organizations", () => {
  test("add, search, sort, edit and delete", async ({ page, visit, api }) => {
    const name = unique("Zzyzx Testworks");
    await visit("/organizations");

    await page.getByRole("button", { name: "Add organization" }).first().click();
    const add = dialog(page, "Add organization");
    await add.getByLabel(/^Name/).fill(name);
    await add.getByLabel("Website").fill("zzyzx.example");
    await add.getByLabel("Industry").fill("Testing");
    await add.getByRole("button", { name: "Save" }).click();
    await expect(add).toBeHidden();
    await expect(toast(page, "Organization added")).toBeVisible();

    // Search
    await page.getByRole("searchbox", { name: "Search organizations" }).fill("zzyzx");
    await expect(dataRows(page)).toHaveCount(1);
    await expect(row(page, name)).toContainText("zzyzx.example");
    await page.getByRole("searchbox", { name: "Search organizations" }).fill("");

    // Sort: ascending, then descending puts the Zzyzx organization first.
    const header = page.getByRole("button", { name: /^Name/ });
    await header.click();
    const first = [...(await api.organizations()).map((o) => o.name)].sort((a, b) => a.localeCompare(b))[0];
    await expect(dataRows(page).first()).toContainText(first);
    await header.click();
    await expect(dataRows(page).first()).toContainText(name);

    // Edit
    await page.getByRole("button", { name: `Edit ${name}` }).click();
    const edit = dialog(page, "Edit organization");
    await edit.getByLabel("Industry").fill("Quality assurance");
    await edit.getByRole("button", { name: "Save" }).click();
    await expect(edit).toBeHidden();
    await expect(row(page, name)).toContainText("Quality assurance");

    // Delete
    await page.getByRole("button", { name: `Delete ${name}` }).click();
    await expect(confirmDialog(page)).toContainText(`Delete ${name}?`);
    await expect(page.getByTestId("delete-impact")).toHaveText("This can't be undone.");
    await confirmDialog(page).getByRole("button", { name: "Delete" }).click();
    await expect(toast(page, "Organization deleted")).toBeVisible();
    await expect(row(page, name)).toHaveCount(0);
    expect((await api.organizations()).some((o) => o.name === name)).toBe(false);
  });

  test("the delete dialog shows the counts, and the linked records go too (D1)", async ({ page, visit, api }) => {
    const org = await api.createOrganization(unique("Doomed Ltd"));
    const contact = await api.createContact(unique("Doomed Person"), { organization_id: org.id });
    const deal = await api.createDeal(unique("Doomed deal"), org.id, { contact_id: contact.id });
    await api.post("/api/activities", { type: "note", description: "A note", occurred_at: new Date().toISOString(), deal_id: deal.id });
    const otherOrg = await api.createOrganization(unique("Survivor Ltd"));

    await visit(`/organizations/${org.id}`);
    await expect(page.getByRole("heading", { level: 1, name: org.name })).toBeVisible();
    await expect(page.getByRole("link", { name: contact.name })).toBeVisible();
    await expect(page.getByRole("link", { name: deal.name })).toBeVisible();

    await page.getByRole("button", { name: "Delete" }).click();
    await expect(page.getByTestId("delete-impact")).toHaveText(
      "This also deletes 1 contact, 1 deal and 1 activity. This can't be undone.",
    );
    await confirmDialog(page).getByRole("button", { name: "Delete" }).click();
    await expect(page).toHaveURL(/\/organizations$/);
    await expect(toast(page, "Organization deleted")).toBeVisible();

    expect(await api.status(`/api/organizations/${org.id}`)).toBe(404);
    expect(await api.status(`/api/contacts/${contact.id}`)).toBe(404);
    expect(await api.status(`/api/deals/${deal.id}`)).toBe(404);
    expect(await api.status(`/api/organizations/${otherOrg.id}`)).toBe(200);
  });

  test.describe(() => {
    test.use({ expectedConsoleErrors: [/status of 404/] });
    test("a deleted record's page says it doesn't exist", async ({ page, visit }) => {
      await visit("/organizations/999999");
      await expect(page.getByText("That organization doesn't exist.")).toBeVisible();
    });
  });
});
