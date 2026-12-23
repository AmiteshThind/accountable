import { checkA11y, expect, test } from "../support/fixtures";
import { EMAILS, expectSignInScreen, fillSignIn, signInHeading } from "../support/people";

const SIGNED_OUT = { cookies: [], origins: [] };

test.describe("signed out", () => {
  test.use({ storageState: SIGNED_OUT });

  for (const path of ["/", "/pipeline", "/deals", "/deals/1", "/contacts", "/contacts/1", "/organizations", "/organizations/1", "/nowhere"]) {
    test(`${path} shows the sign-in screen and asks the API for nothing (A1)`, async ({ page }) => {
      const asked: string[] = [];
      page.on("request", (request) => {
        if (new URL(request.url()).pathname.startsWith("/api")) asked.push(request.url());
      });
      await page.goto(path);
      await expectSignInScreen(page);
      expect(asked).toEqual([]);
    });
  }

  test("the sign-in screen is accessible in light and dark mode", async ({ page }) => {
    await page.goto("/");
    await expectSignInScreen(page);
    await expect(page.getByLabel("Email")).toBeFocused();
    await checkA11y(page);
    await page.evaluate(() => window.localStorage.setItem("accountable:theme", '"dark"'));
    await page.reload();
    await expectSignInScreen(page);
    await checkA11y(page);
  });

  test("signing in shows the page that was asked for, and lasts through a reload (A2, A4)", async ({ page }) => {
    await page.goto("/contacts");
    await fillSignIn(page, EMAILS.sam);
    await expect(page.getByRole("heading", { level: 1, name: "Contacts" })).toBeVisible();
    await expect(page).toHaveURL(/\/contacts$/);
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Contacts" })).toBeVisible();
  });

  test("signing out shows the sign-in screen, and stays signed out (A6)", async ({ page }) => {
    await page.goto("/deals");
    await fillSignIn(page, EMAILS.sam);
    await expect(page.getByRole("heading", { level: 1, name: "Deals" })).toBeVisible();
    await page.getByRole("button", { name: "Sign out" }).click();
    await expectSignInScreen(page);
    await expect(page.getByText("You've been signed out.")).toHaveCount(0);
    await page.reload();
    await expectSignInScreen(page);
  });

  test.describe("with the wrong password", () => {
    test.use({ expectedConsoleErrors: [/status of 400/] });

    test("one message covers a wrong email and a wrong password (A2)", async ({ page }) => {
      await page.goto("/");
      for (const [email, password] of [
        [EMAILS.jane, "wrong"],
        ["nobody@example.com", "wrong"],
      ] as const) {
        await fillSignIn(page, email, password);
        await expect(page.getByRole("alert")).toHaveText("That email and password don't match. Check them and try again.");
        await expect(page.getByLabel("Email")).toHaveValue(email);
      }
      await expect(signInHeading(page)).toBeVisible();
    });
  });
});
