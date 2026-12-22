import type { Page } from "@playwright/test";
import { expect, test } from "../support/fixtures";
import { dialog, toast, unique } from "../support/ui";

const LIGHT_PAGE = "rgb(240, 244, 245)";
const DARK_PAGE = "rgb(4, 35, 46)";
const BLACK = "rgb(0, 0, 0)";
const SEA_MIST = "rgb(205, 216, 219)";

const background = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => getComputedStyle(el).backgroundColor);
const textColor = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => getComputedStyle(el).color);
const darkToggle = (page: Page) =>
  page.getByRole("switch", { name: "Dark mode" });

async function turnOnDarkMode(page: Page) {
  await darkToggle(page).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
}

/** Notes the mode at the moment <body> is parsed, which is before anything can be drawn. */
async function recordModeBeforeFirstPaint(page: Page) {
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      if (!document.body) return;
      sessionStorage.setItem(
        "modeAtBody",
        document.documentElement.getAttribute("data-theme") ?? "light",
      );
      observer.disconnect();
    }).observe(document, { childList: true, subtree: true });
  });
}

const modeAtFirstPaint = (page: Page) =>
  page.evaluate(() => sessionStorage.getItem("modeAtBody"));

test.describe("G8: dark mode", () => {
  test("opens in light mode", async ({ page, visit }) => {
    await visit("/");
    await expect(page.locator("html")).not.toHaveAttribute("data-theme");
    await expect(darkToggle(page)).not.toBeChecked();
    expect(await background(page, "body")).toBe(LIGHT_PAGE);
  });

  test("the toggle switches every page to dark mode, and it's remembered after a reload", async ({
    page,
    visit,
  }) => {
    await recordModeBeforeFirstPaint(page);
    await visit("/");
    await turnOnDarkMode(page);
    await expect(darkToggle(page)).toBeChecked();
    expect(await background(page, "body")).toBe(DARK_PAGE);
    expect(await background(page, "main .panel")).toBe(BLACK);
    expect(await textColor(page, "main h1")).toBe(SEA_MIST);

    await page.reload();
    await expect(page.locator("main h1").first()).toBeVisible();
    expect(await modeAtFirstPaint(page), "no flash of light mode").toBe("dark");
    await expect(darkToggle(page)).toBeChecked();
    expect(await background(page, "body")).toBe(DARK_PAGE);

    for (const name of ["Pipeline", "Deals", "Contacts", "Organizations"]) {
      await page.getByRole("link", { name, exact: true }).click();
      await expect(page.locator("main h1").first()).toHaveText(name);
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      expect(await background(page, "body")).toBe(DARK_PAGE);
    }
  });

  test("switching back to light is remembered too", async ({ page, visit }) => {
    await recordModeBeforeFirstPaint(page);
    await visit("/deals");
    await turnOnDarkMode(page);
    await darkToggle(page).click();
    await expect(page.locator("html")).not.toHaveAttribute("data-theme");
    await page.reload();
    await expect(page.locator("main h1").first()).toBeVisible();
    expect(await modeAtFirstPaint(page)).toBe("light");
    await expect(darkToggle(page)).not.toBeChecked();
    expect(await background(page, "body")).toBe(LIGHT_PAGE);
  });

  test("works with the keyboard", async ({ page, visit }) => {
    await visit("/");
    await darkToggle(page).focus();
    await page.keyboard.press("Space");
    await expect(darkToggle(page)).toBeChecked();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  });

  test("charts, tooltips, dialogs and messages follow the mode", async ({
    page,
    visit,
  }) => {
    await visit("/");
    const axisColor = () =>
      page
        .locator(".recharts-cartesian-axis-tick-value")
        .first()
        .evaluate((el) => getComputedStyle(el).fill);
    const dotCenter = () =>
      page
        .locator(".recharts-area-dots circle")
        .first()
        .evaluate((el) => getComputedStyle(el).fill);
    expect(await dotCenter()).toBe("rgb(255, 255, 255)");
    const lightAxis = await axisColor();

    await turnOnDarkMode(page);
    expect(await dotCenter()).toBe(BLACK);
    expect(await axisColor()).not.toBe(lightAxis);
    await page
      .locator(".recharts-surface")
      .first()
      .hover({ position: { x: 300, y: 120 } });
    expect(await background(page, ".recharts-tooltip-wrapper > *")).toBe(
      SEA_MIST,
    );

    await page.goto("/organizations");
    await page
      .getByRole("button", { name: "Add organization" })
      .first()
      .click();
    const add = dialog(page, "Add organization");
    expect(
      await add.evaluate((el) => getComputedStyle(el).backgroundColor),
    ).toBe(BLACK);
    await add.getByLabel(/^Name/).fill(unique("Nightshift Ltd"));
    await add.getByRole("button", { name: "Save" }).click();
    const message = toast(page, "Organization added");
    await expect(message).toBeVisible();
    expect(
      await message.evaluate(
        (el) => getComputedStyle(el.closest("li")!).backgroundColor,
      ),
    ).toBe(SEA_MIST);
  });

  test("the dashboard and pipeline pass the accessibility check in dark mode", async ({
    page,
    visit,
  }, testInfo) => {
    for (const [name, path] of [
      ["dashboard", "/"],
      ["pipeline", "/pipeline"],
    ] as const) {
      await visit(path);
      await page.screenshot({
        path: testInfo.outputPath(`${name}-light.png`),
        fullPage: true,
      });
      await turnOnDarkMode(page);
      // Load the page again in dark mode, so axe measures colors after their transitions finish.
      await visit(path);
      await page.screenshot({
        path: testInfo.outputPath(`${name}-dark.png`),
        fullPage: true,
      });
      await darkToggle(page).click();
    }
  });
});
