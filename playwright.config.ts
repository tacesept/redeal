import "./scripts/load-env";
import { defineConfig } from "@playwright/test";
import { testDatabase } from "./tests/test-database";

const origin = "http://127.0.0.1:3100";

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  globalSetup: "./tests/setup-e2e.ts",
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 10_000 },
  use: { baseURL: origin, browserName: "chromium", trace: "retain-on-failure" },
  webServer: {
    command: "pnpm dev --hostname 127.0.0.1 --port 3100",
    port: 3100,
    timeout: 60_000,
    env: {
      DATABASE_URL: testDatabase(),
      DATABASE_URL_UNPOOLED: "",
      BETTER_AUTH_URL: origin,
      BETTER_AUTH_SECRET: "local-playwright-only-secret-32-characters",
      IMAGE_STORAGE_DRIVER: "local",
      REDEAL_DIST_DIR: ".next-e2e",
    },
  },
});
