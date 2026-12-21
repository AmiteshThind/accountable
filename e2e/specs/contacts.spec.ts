import { expect, test } from "../support/fixtures";
import { confirmDialog, dataRows, dialog, row, unique, toast } from "../support/ui";

const STATUSES = [
  ["lead", "Lead"],
  ["qualified", "Qualified"],
  ["customer", "Customer"],
] as const;

test.describe("criteria 2 and 3: contacts", () => {
  test("add contacts at each status and filter by them, with the counts", async ({ page, visit, api }) => {
    const org = (await api.organizations())[0];
    await visit("/contacts");
    const added: string[] = [];
    for (const [value, label] of STATUSES) {
      const name = unique(`${label} Person`);
      added.push(name);
      await page.getByRole("button", { name: "Add contact" }).first().click();
      const add = dialog(page, "Add contact");
      await add.getByLabel(/^Name/).fill(name);
      await add.getByLabel("Email").fill(`${value}@example.com`);
      await add.getByLabel("Organization").selectOption({ label: org.name });
      await add.getByLabel("Status").selectOption(value);
      await add.getByRole("button", { name: "Save" }).click();
      await expect(add).toBeHidden();
    }

    const contacts = await api.contacts();
    await expect(page.getByRole("tab", { name: /^All/ })).toContainText(String(contacts.length));
    for (const [i, [value, label]] of STATUSES.entries()) {
      const count = contacts.filter((c) => c.status === value).length;
      const tab = page.getByRole("tab", { name: new RegExp(`^${label}`) });
      await expect(tab).toContainText(String(count));
      await tab.click();
      await expect(tab).toHaveAttribute("aria-selected", "true");
      await expect(dataRows(page)).toHaveCount(Math.min(count, 25));
      await expect(page.getByTestId("page-count")).toContainText(`of ${count}`);
      await page.getByRole("searchbox", { name: "Search contacts" }).fill(added[i]!);
      await expect(dataRows(page)).toHaveCount(1);
      for (const other of added.filter((_, j) => j !== i)) {
        await page.getByRole("searchbox", { name: "Search contacts" }).fill(other);
        await expect(dataRows(page)).toHaveCount(0);
      }
      await page.getByRole("searchbox", { name: "Search contacts" }).fill("");
    }
  });

  test("search, sort and edit", async ({ page, visit, api }) => {
    const contact = await api.createContact(unique("Aaaron Searchable"), { email: "aaaron@search.example" });
    await visit("/contacts");
    await page.getByRole("searchbox", { name: "Search contacts" }).fill("search.example");
    await expect(dataRows(page)).toHaveCount(1);
    await page.getByRole("searchbox", { name: "Search contacts" }).fill("");

    await page.getByRole("button", { name: /^Name/ }).click();
    await expect(dataRows(page).first()).toContainText(contact.name);

    await page.getByRole("button", { name: `Edit ${contact.name}` }).click();
    const edit = dialog(page, "Edit contact");
    await edit.getByLabel("Job title").fill("Head of Testing");
    await edit.getByLabel("Status").selectOption("customer");
    await edit.getByRole("button", { name: "Save" }).click();
    await expect(edit).toBeHidden();
    await expect(row(page, contact.name)).toContainText("Head of Testing");
    await expect(row(page, contact.name)).toContainText("Customer");
  });

  test("deleting a contact leaves their deals with no main contact (D2)", async ({ page, visit, api }) => {
    const org = await api.createOrganization(unique("Keeper Co"));
    const contact = await api.createContact(unique("Leaving Person"), { organization_id: org.id });
    const deal = await api.createDeal(unique("Kept deal"), org.id, { contact_id: contact.id });
    await visit("/contacts");
    await page.getByRole("searchbox", { name: "Search contacts" }).fill(contact.name);
    await page.getByRole("button", { name: `Delete ${contact.name}` }).click();
    await expect(page.getByTestId("delete-impact")).toContainText("This can't be undone.");
    await confirmDialog(page).getByRole("button", { name: "Delete" }).click();
    await expect(toast(page, "Contact deleted")).toBeVisible();
    await expect(dataRows(page)).toHaveCount(0);

    const kept = await api.get(`/api/deals/${deal.id}`);
    expect(kept.contact_id).toBeNull();
    expect(await api.status(`/api/organizations/${org.id}`)).toBe(200);
  });

  test("the record page shows the organization and deals", async ({ page, visit, api }) => {
    const org = await api.createOrganization(unique("Linked Org"));
    const contact = await api.createContact(unique("Linked Person"), { organization_id: org.id, email: "linked@example.com" });
    const deal = await api.createDeal(unique("Linked deal"), org.id, { contact_id: contact.id, value: 4200 });
    await visit("/contacts");
    await page.getByRole("searchbox", { name: "Search contacts" }).fill(contact.name);
    await row(page, contact.name).getByText(contact.email).click();
    await expect(page).toHaveURL(new RegExp(`/contacts/${contact.id}$`));
    await expect(page.getByRole("heading", { level: 1, name: contact.name })).toBeVisible();
    await expect(page.getByRole("link", { name: org.name }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: deal.name })).toBeVisible();
    await page.getByRole("link", { name: org.name }).first().click();
    await expect(page.getByRole("heading", { level: 1, name: org.name })).toBeVisible();
    await expect(page.getByRole("link", { name: contact.name })).toBeVisible();
  });
});
