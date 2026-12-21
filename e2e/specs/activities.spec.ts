import type { Page } from "@playwright/test";
import { addDays, today } from "../support/api";
import { expect, test } from "../support/fixtures";
import { confirmDialog, dialog, unique, toast } from "../support/ui";

async function log(page: Page, type: "Note" | "Call" | "Email", description: string, followUp?: string) {
  const form = page.getByRole("form", { name: "Log activity" });
  await form.getByRole("button", { name: type, exact: true }).click();
  await form.getByLabel("Description").fill(description);
  if (followUp) await form.getByLabel("Follow-up date (optional)").fill(followUp);
  await form.getByRole("button", { name: "Log activity" }).click();
  await expect(toast(page, "Activity logged")).toBeVisible();
  await expect(page.getByTestId("timeline-entry").first()).toContainText(description);
}

test.describe("criterion 5: activities and follow-ups", () => {
  test("notes, calls and emails with follow-ups, on a contact and a deal, newest first", async ({ page, visit, api }) => {
    const org = await api.createOrganization(unique("Timeline Co"));
    const contact = await api.createContact(unique("Timeline Person"), { organization_id: org.id });
    const deal = await api.createDeal(unique("Timeline deal"), org.id, { contact_id: contact.id });

    await visit(`/contacts/${contact.id}`);
    await log(page, "Note", "Met at the trade show");
    await log(page, "Call", "Called about the budget", addDays(today(), 3));
    await log(page, "Email", "Sent the brochure");
    const entries = page.getByTestId("timeline-entry");
    await expect(entries).toHaveCount(3);
    await expect(entries.nth(0)).toContainText("Sent the brochure");
    await expect(entries.nth(1)).toContainText("Called about the budget");
    await expect(entries.nth(1)).toContainText("Follow up");
    await expect(entries.nth(2)).toContainText("Met at the trade show");

    await visit(`/deals/${deal.id}`);
    await log(page, "Call", "Walked through the proposal", addDays(today(), 1));
    // A stage change shows in the timeline too.
    await page.getByRole("navigation", { name: "Stage" }).getByRole("button", { name: "Qualified" }).click();
    await expect(page.getByTestId("timeline-entry").first()).toContainText("Moved from New to Qualified");
    await expect(page.getByTestId("timeline-entry").nth(1)).toContainText("Walked through the proposal");

    // The deal's activity also shows on its main contact's timeline.
    await visit(`/contacts/${contact.id}`);
    const fromDeal = page.getByTestId("timeline-entry").filter({ hasText: "Walked through the proposal" });
    await expect(fromDeal).toBeVisible();
    await expect(fromDeal.getByRole("link", { name: new RegExp(deal.name) })).toBeVisible();
  });

  test("edit and delete an activity", async ({ page, visit, api }) => {
    const contact = await api.createContact(unique("Editable Person"));
    await api.post("/api/activities", { type: "note", description: "First draft", occurred_at: new Date().toISOString(), contact_id: contact.id });
    await visit(`/contacts/${contact.id}`);
    const entry = page.getByTestId("timeline-entry").filter({ hasText: "First draft" });
    await entry.getByRole("button", { name: "Edit activity" }).click();
    const edit = dialog(page, "Edit activity");
    await edit.getByLabel("Description").fill("Final version");
    await edit.getByRole("button", { name: "Save" }).click();
    await expect(edit).toBeHidden();
    await expect(page.getByTestId("timeline-entry").first()).toContainText("Final version");

    await page.getByTestId("timeline-entry").first().getByRole("button", { name: "Delete activity" }).click();
    await confirmDialog(page).getByRole("button", { name: "Delete" }).click();
    await expect(toast(page, "Activity deleted")).toBeVisible();
    await expect(page.getByTestId("timeline-entry")).toHaveCount(0);
  });

  test("a follow-up marked done leaves the dashboard", async ({ page, visit, api }) => {
    const contact = await api.createContact(unique("Follow Person"));
    const description = unique("Send the contract");
    await api.post("/api/activities", {
      type: "email",
      description,
      occurred_at: new Date().toISOString(),
      contact_id: contact.id,
      follow_up_date: addDays(today(), 2),
    });
    await visit("/");
    const item = page.getByTestId("upcoming-list").getByTestId("follow-up").filter({ hasText: description });
    await expect(item).toBeVisible();
    await item.getByRole("checkbox", { name: `Mark done: ${description}` }).click();
    await expect(toast(page, "Follow-up marked done")).toBeVisible();
    await expect(page.getByTestId("follow-up").filter({ hasText: description })).toHaveCount(0);

    // It shows as done on the contact's timeline.
    await visit(`/contacts/${contact.id}`);
    await expect(page.getByTestId("timeline-entry").first().getByRole("checkbox")).toBeChecked();
  });
});
