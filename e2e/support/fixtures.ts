import AxeBuilder from "@axe-core/playwright";
import { test as base, expect, type Page } from "@playwright/test";
import { Api } from "./api";

/** Runs an accessibility check on what's on screen, failing on any serious or critical issue. */
export async function checkA11y(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(
    serious.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(", ")})`),
    "accessibility problems",
  ).toEqual([]);
}

interface Fixtures {
  /** Console errors a test expects, such as Chrome's note about a 404 on a not-found page. */
  expectedConsoleErrors: RegExp[];
  api: Api;
  /** Opens a path, waits for the page to load, and checks its accessibility. */
  visit: (path: string) => Promise<void>;
}

export const test = base.extend<Fixtures>({
  expectedConsoleErrors: [[], { option: true }],
  page: async ({ page, expectedConsoleErrors }, use) => {
    // G7: any error in the browser's console fails the test.
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    page.on("pageerror", (error) => errors.push(error.message));
    await use(page);
    expect(
      errors.filter((e) => !expectedConsoleErrors.some((pattern) => pattern.test(e))),
      "browser console errors",
    ).toEqual([]);
  },
  api: async ({}, use) => {
    const api = await Api.open();
    await use(api);
    await api.close();
  },
  visit: async ({ page }, use) => {
    await use(async (path: string) => {
      await page.goto(path);
      await expect(page.locator("main h1").first()).toBeVisible();
      await expect(page.getByText("Loading")).toHaveCount(0);
      await checkA11y(page);
    });
  },
});

export { expect };
