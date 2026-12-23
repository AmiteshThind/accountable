import fs from "node:fs";
import path from "node:path";
import { expect, type Page } from "@playwright/test";
import { AUTH_URL } from "../ports";

const standIn = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "auth-stand-in", "people.json"), "utf8")) as {
  password: string;
  people: { email: string }[];
};

export const PASSWORD = standIn.password;
export const EMAILS = { jane: standIn.people[0]!.email, sam: standIn.people[1]!.email };

/** The header that signs an API request in, without a browser. */
export async function bearer(who: keyof typeof EMAILS): Promise<{ Authorization: string }> {
  const response = await fetch(`${AUTH_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    body: JSON.stringify({ email: EMAILS[who], password: PASSWORD }),
  });
  const { access_token: token } = (await response.json()) as { access_token: string };
  return { Authorization: `Bearer ${token}` };
}

export async function fillSignIn(page: Page, email: string, password = PASSWORD): Promise<void> {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

export const signInHeading = (page: Page) => page.getByRole("heading", { name: "Sign in to see your pipeline." });

export async function expectSignInScreen(page: Page): Promise<void> {
  await expect(signInHeading(page)).toBeVisible();
  await expect(page.getByRole("navigation")).toHaveCount(0);
}
