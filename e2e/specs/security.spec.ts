import fs from "node:fs";
import path from "node:path";
import { AUTH_URL, BUILD_PATH, DB_PATH } from "../ports";
import { expect, test } from "../support/fixtures";
import { dialog, unique } from "../support/ui";

test.describe("security", () => {
  test("harmful names and notes show as plain text, and nothing runs", async ({ page, visit, api }) => {
    const script = `<script>window.__pwned = 1</script>${unique("Evil")}`;
    const image = `<img src=x onerror="window.__pwned = 2">`;
    await visit("/organizations");
    await page.getByRole("button", { name: "Add organization" }).first().click();
    const add = dialog(page, "Add organization");
    await add.getByLabel(/^Name/).fill(script);
    await add.getByLabel("Notes").fill(image);
    await add.getByRole("button", { name: "Save" }).click();
    await expect(add).toBeHidden();

    const org = (await api.organizations()).find((o) => o.name === script);
    await api.createContact(image, { organization_id: org.id });
    await visit(`/organizations/${org.id}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(script);
    await expect(page.getByText(image).first()).toBeVisible();
    await visit("/contacts");
    await expect(page.getByText(image)).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { __pwned?: number }).__pwned)).toBeUndefined();
    await expect(page.locator("img[src=x]")).toHaveCount(0);
  });

  test("a javascript: website is refused", async ({ page, visit, api }) => {
    await visit("/organizations");
    await page.getByRole("button", { name: "Add organization" }).first().click();
    const add = dialog(page, "Add organization");
    await add.getByLabel(/^Name/).fill(unique("Sneaky"));
    await add.getByLabel("Website").fill("javascript:alert(1)");
    await add.getByRole("button", { name: "Save" }).click();
    await expect(add.getByText("Websites must start with http:// or https://.")).toBeVisible();
    await expect(add).toBeVisible();
    await expect(api.createOrganization("Sneaky API", { website: "javascript:alert(1)" })).rejects.toThrow(/422/);
  });

  test("the app makes no requests to the internet", async ({ page, visit }) => {
    const outside: string[] = [];
    page.on("request", (r) => {
      const url = new URL(r.url());
      if (!["127.0.0.1", "localhost"].includes(url.hostname) && url.protocol !== "data:") outside.push(r.url());
    });
    for (const path of ["/", "/pipeline", "/deals", "/contacts", "/organizations"]) await visit(path);
    await page.goto("/deals/1");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(outside).toEqual([]);
  });

  test("pages are served with a strict Content-Security-Policy", async ({ page }) => {
    const response = await page.goto("/");
    const csp = response?.headers()["content-security-policy"] ?? "";
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).toContain("frame-ancestors 'none'");
  });

  test("the built files hold the Supabase address, and nothing about the database (X14)", () => {
    const files = fs.readdirSync(BUILD_PATH, { recursive: true, withFileTypes: true }).filter((file) => file.isFile());
    const built = files.map((file) => fs.readFileSync(path.join(file.parentPath, file.name), "latin1")).join("\n");
    expect(built).toContain(AUTH_URL);
    expect(built).not.toContain("DATABASE_URL");
    expect(built).not.toContain(DB_PATH);
  });
});
