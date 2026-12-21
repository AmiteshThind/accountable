import type { Locator, Page } from "@playwright/test";

/** A short name no sample record uses, so tests can find what they added. */
export function unique(prefix: string): string {
  return `${prefix} ${Date.now().toString(36).slice(-5)}${Math.floor(Math.random() * 1000)}`;
}

export function row(page: Page, text: string): Locator {
  return page.getByRole("row").filter({ hasText: text });
}

/** The data rows of the table on the page (the first row is the header). */
export function dataRows(page: Page): Locator {
  return page.locator("tbody tr");
}

export function dialog(page: Page, name: string): Locator {
  return page.getByRole("dialog", { name });
}

export function confirmDialog(page: Page): Locator {
  return page.getByRole("alertdialog");
}

/** "Dec 21, 2026", as the app shows dates. */
export function usDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y!, m! - 1, d!).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/** A toast message. Radix also copies it into a screen-reader announcer, so look only in the toast list. */
export function toast(page: Page, text: string): Locator {
  return page.getByRole("region", { name: /Notifications/ }).getByText(text, { exact: true }).last();
}
