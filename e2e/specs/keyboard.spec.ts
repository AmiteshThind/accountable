import { expect, test } from "../support/fixtures";

test.describe("keyboard", () => {
  test("/ focuses the search box, and Enter opens a row", async ({ page, visit, api }) => {
    const [deal] = await api.deals();
    await visit("/deals");
    await page.locator("body").press("/");
    const search = page.getByRole("searchbox", { name: "Search deals" });
    await expect(search).toBeFocused();
    await page.keyboard.type(deal.name);
    await page.getByRole("link", { name: deal.name }).first().focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/deals\/\d+$/);
    await expect(page.getByRole("heading", { level: 1, name: deal.name })).toBeVisible();

    await visit("/pipeline");
    await page.locator("body").press("/");
    await expect(page.getByRole("searchbox", { name: /Filter deals/ })).toBeFocused();
  });

  test("focus rings show", async ({ page, visit }) => {
    await visit("/");
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press("Tab");
      const ring = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        const style = getComputedStyle(el);
        return { tag: el.tagName, outline: style.outlineStyle !== "none" && style.outlineWidth !== "0px", shadow: style.boxShadow !== "none" };
      });
      expect(ring.outline || ring.shadow, `focus ring on ${ring.tag}`).toBe(true);
    }
  });

  test("dialogs keep focus inside, and Escape closes them", async ({ page, visit }) => {
    await visit("/deals");
    await page.getByRole("button", { name: "Add deal" }).first().click();
    const add = page.getByRole("dialog", { name: "Add deal" });
    await expect(add).toBeVisible();
    for (let i = 0; i < 15; i++) {
      await page.keyboard.press("Tab");
      expect(await page.evaluate(() => !!document.activeElement?.closest("[role=dialog]"))).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(add).toBeHidden();
    await expect(page.getByRole("button", { name: "Add deal" }).first()).toBeFocused();
  });

  test("the skip link goes to the content", async ({ page, visit }) => {
    await visit("/contacts");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#main$/);
  });
});
