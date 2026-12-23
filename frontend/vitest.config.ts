import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  define: {
    __SUPABASE_URL__: JSON.stringify("http://127.0.0.1:9"),
    __SUPABASE_PUBLISHABLE_KEY__: JSON.stringify("test"),
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    // A stray .only must fail the run, not skip the other tests.
    allowOnly: false,
    // Slow tests fail here because CI's machine is much slower. CI itself gets the usual limit.
    testTimeout: process.env.CI ? 5_000 : 1_000,
    css: { modules: { classNameStrategy: "non-scoped" } },
    coverage: {
      provider: "v8",
      include: ["src/domain/**", "src/shared/lib/**"],
      exclude: ["**/*.test.*"],
      thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
    },
  },
});
