import fs from "node:fs";
import path from "node:path";
import { defineConfig } from "@playwright/test";
import { API_PORT, BASE_URL, DB_PATH, WEB_PORT } from "./ports";

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const env = {
  ACCOUNTABLE_DB: DB_PATH,
  ACCOUNTABLE_API_PORT: String(API_PORT),
  ACCOUNTABLE_WEB_PORT: String(WEB_PORT),
};

export default defineConfig({
  testDir: "./specs",
  // The tests share one database, so they run one at a time.
  workers: 1,
  fullyParallel: false,
  // A stray test.only must fail the run, not skip the other tests.
  forbidOnly: true,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 7_000 },
  // On CI, also an HTML report, which the workflow uploads if the run fails.
  reporter: process.env.CI
    ? [["list"], ["html", { open: "never", outputFolder: "../playwright-report" }]]
    : [["list"]],
  outputDir: "../test-results",
  projects: [
    { name: "app", testIgnore: /performance\.spec\.ts/ },
    // The performance test adds about 1,000 records of each kind, so it runs after everything else.
    { name: "performance", testMatch: /performance\.spec\.ts/, dependencies: ["app"] },
  ],
  use: {
    baseURL: BASE_URL,
    channel: "chrome",
    viewport: { width: 1440, height: 1000 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: [
    {
      // A fresh sample database for every run, then the API.
      command: "uv run python -m backend.seed && uv run python -m backend",
      cwd: "..",
      env,
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      stdout: "ignore",
      stderr: "pipe",
    },
    {
      // The production build, served with the strict Content-Security-Policy.
      command: "npm run build --workspace frontend && npm run preview --workspace frontend",
      cwd: "..",
      env,
      url: BASE_URL,
      reuseExistingServer: false,
      timeout: 120_000,
      stdout: "ignore",
      stderr: "pipe",
    },
  ],
});
