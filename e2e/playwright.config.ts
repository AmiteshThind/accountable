import fs from "node:fs";
import path from "node:path";
import { defineConfig } from "@playwright/test";
import { AI_PORT, AI_URL, APP_PORT, AUTH_PORT, AUTH_URL, BASE_URL, BUILD_PATH, databaseUrl, DB_PATH, SESSION_PATH } from "./ports";

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const env = {
  // These win over the real settings on this computer, so the tests never touch Supabase or OpenRouter.
  DATABASE_URL: databaseUrl(DB_PATH),
  SUPABASE_URL: AUTH_URL,
  SUPABASE_PUBLISHABLE_KEY: "test",
  OPENROUTER_API_KEY: "test",
  OPENROUTER_MODEL: "stand-in",
  OPENROUTER_URL: AI_URL,
  ACCOUNTABLE_API_PORT: String(APP_PORT),
  ACCOUNTABLE_FRONTEND: BUILD_PATH,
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
  reporter: [["list"]],
  outputDir: "../test-results",
  projects: [
    { name: "sign-in", testMatch: /sign-in\.setup\.ts/, use: { storageState: { cookies: [], origins: [] } } },
    { name: "app", testIgnore: /(performance\.spec|\.setup)\.ts/, dependencies: ["sign-in"] },
    // The performance test adds about 1,000 records of each kind, so it runs after everything else.
    { name: "performance", testMatch: /performance\.spec\.ts/, dependencies: ["app"] },
  ],
  use: {
    baseURL: BASE_URL,
    storageState: SESSION_PATH,
    channel: "chrome",
    viewport: { width: 1440, height: 1000 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: [
    {
      command: "node auth-stand-in/server.mjs",
      env: { AUTH_STAND_IN_PORT: String(AUTH_PORT) },
      url: `${AUTH_URL}/auth/v1/.well-known/jwks.json`,
      reuseExistingServer: false,
      stdout: "ignore",
      stderr: "pipe",
    },
    {
      command: "node ai-stand-in/server.mjs",
      env: { AI_STAND_IN_PORT: String(AI_PORT) },
      url: AI_URL,
      reuseExistingServer: false,
      stdout: "ignore",
      stderr: "pipe",
    },
    {
      // The built app on a fresh sample database, served by the backend as it is on Render.
      command: `npm run build -- -- --outDir "${BUILD_PATH}" --emptyOutDir && uv run python -m backend.seed && uv run python -m backend`,
      cwd: "..",
      env,
      url: `${BASE_URL}/api/health`,
      reuseExistingServer: false,
      timeout: 120_000,
      stdout: "ignore",
      stderr: "pipe",
    },
  ],
});
