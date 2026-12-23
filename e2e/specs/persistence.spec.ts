import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { request } from "@playwright/test";
import { AUTH_URL, databaseUrl } from "../ports";
import { expect, test } from "../support/fixtures";
import { bearer } from "../support/people";
import { dataRows, dialog, unique } from "../support/ui";

const ROOT = path.resolve(__dirname, "..", "..");
const PORT = 8792;
const python = process.platform === "win32" ? path.join(ROOT, ".venv", "Scripts", "python.exe") : path.join(ROOT, ".venv", "bin", "python");

async function startServer(db: string): Promise<ChildProcess> {
  const server = spawn(python, ["-m", "backend"], {
    cwd: ROOT,
    env: { ...process.env, DATABASE_URL: databaseUrl(db), SUPABASE_URL: AUTH_URL, SUPABASE_PUBLISHABLE_KEY: "test", ACCOUNTABLE_API_PORT: String(PORT), ACCOUNTABLE_RELOAD: "" },
    stdio: "ignore",
  });
  const ctx = await request.newContext();
  for (let i = 0; i < 100; i++) {
    try {
      if ((await ctx.get(`http://127.0.0.1:${PORT}/api/health`)).ok()) break;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  await ctx.dispose();
  return server;
}

async function stopServer(server: ChildProcess): Promise<void> {
  const exited = new Promise((resolve) => server.once("exit", resolve));
  server.kill();
  await exited;
}

test.describe("criterion 2: changes last", () => {
  test("changes survive a reload", async ({ page, visit }) => {
    const name = unique("Reload Survivor");
    await visit("/organizations");
    await page.getByRole("button", { name: "Add organization" }).first().click();
    const add = dialog(page, "Add organization");
    await add.getByLabel(/^Name/).fill(name);
    await add.getByRole("button", { name: "Save" }).click();
    await expect(add).toBeHidden();
    await page.reload();
    await page.getByRole("searchbox", { name: "Search organizations" }).fill(name);
    await expect(dataRows(page)).toHaveCount(1);
  });

  test("changes survive a server restart, and the seed command brings the sample data back", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "accountable-restart-"));
    const db = path.join(dir, "accountable.db");
    const api = await request.newContext({ baseURL: `http://127.0.0.1:${PORT}`, extraHTTPHeaders: await bearer("jane") });
    let server = await startServer(db);
    try {
      // A new database is seeded on first start (S5).
      const sample = (await (await api.get("/api/organizations?today=2026-01-01")).json()) as unknown[];
      expect(sample.length).toBe(15);
      const res = await api.post("/api/organizations?today=2026-01-01", { data: { name: "Restart Survivor" } });
      expect(res.status()).toBe(201);

      await stopServer(server);
      server = await startServer(db);
      const after = (await (await api.get("/api/organizations?today=2026-01-01")).json()) as { name: string }[];
      expect(after.length).toBe(16);
      expect(after.some((o) => o.name === "Restart Survivor")).toBe(true);
      await stopServer(server);

      // npm run seed resets it to the sample data (G3).
      const seed = spawnSync("npm", ["run", "seed"], { cwd: ROOT, env: { ...process.env, DATABASE_URL: databaseUrl(db), SUPABASE_URL: AUTH_URL, SUPABASE_PUBLISHABLE_KEY: "test" }, encoding: "utf8", shell: process.platform === "win32" });
      expect(seed.status, seed.stderr).toBe(0);
      expect(seed.stdout).toContain("15 organizations, 45 contacts, 60 deals and 150 activities");

      server = await startServer(db);
      const reset = (await (await api.get("/api/organizations?today=2026-01-01")).json()) as { name: string }[];
      expect(reset.length).toBe(15);
      expect(reset.some((o) => o.name === "Restart Survivor")).toBe(false);
    } finally {
      if (server.exitCode === null) await stopServer(server);
      await api.dispose();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
