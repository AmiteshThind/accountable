import { expect, test } from "@playwright/test";
import { SESSION_PATH } from "../ports";
import { EMAILS, fillSignIn } from "../support/people";

test("sign in once for the other tests", async ({ page }) => {
  await page.goto("/");
  await fillSignIn(page, EMAILS.jane);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Good (morning|afternoon|evening)/);
  await page.context().storageState({ path: SESSION_PATH });
});
