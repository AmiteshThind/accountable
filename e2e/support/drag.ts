import type { Locator, Page } from "@playwright/test";

/**
 * Drags with real mouse steps, as a person would. `where` says whether to drop above or below
 * the middle of the target, or in the middle.
 */
export async function drag(page: Page, source: Locator, target: Locator, where: "above" | "below" | "middle" = "middle"): Promise<void> {
  await source.scrollIntoViewIfNeeded();
  const from = await source.boundingBox();
  if (!from) throw new Error("The card to drag isn't on screen.");
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  // Move a little first so the drag starts.
  await page.mouse.move(from.x + from.width / 2 + 10, from.y + from.height / 2 + 10, { steps: 4 });
  const to = await target.boundingBox();
  if (!to) throw new Error("The drop target isn't on screen.");
  const y = where === "above" ? to.y + to.height * 0.2 : where === "below" ? to.y + to.height * 0.8 : to.y + to.height / 2;
  await page.mouse.move(to.x + to.width / 2, y, { steps: 20 });
  await page.waitForTimeout(150);
  await page.mouse.move(to.x + to.width / 2, y + 1, { steps: 2 });
  await page.mouse.up();
}
