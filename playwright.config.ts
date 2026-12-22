import "./scripts/load-env";
import { join } from "node:path";
import { defineConfig } from "@playwright/test";
import { e2eAuthSecret } from "./tests/test-mail";
import { testDatabase } from "./tests/test-database";

const origin = "http://127.0.0.1:3100";

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  globalSetup: "./tests/setup-e2e.ts",
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: origin,
    browserName: "chromium",
    actionTimeout: 15_000,
    trace: "off",
  },
  webServer: {
    command: `pnpm ${process.env.E2E_PRODUCTION === "1" ? "start" : "dev"} --hostname 127.0.0.1 --port 3100`,
    port: 3100,
    timeout: 60_000,
    env: {
      APP_NAME: "ReDeal",
      DATABASE_URL: testDatabase(),
      DATABASE_URL_UNPOOLED: "",
      BETTER_AUTH_URL: origin,
      BETTER_AUTH_SECRET: e2eAuthSecret,
      SMTP_HOST: "127.0.0.1",
      SMTP_PORT: process.env.MAILPIT_SMTP_PORT ?? "1025",
      SMTP_SECURITY: "none",
      SMTP_USER: "",
      SMTP_PASSWORD: "",
      EMAIL_FROM: "no-reply@redeal.test",
      IMAGE_STORAGE_DRIVER: "local",
      IMAGE_STORAGE_DIRECTORY: join(process.cwd(), ".uploads", "e2e"),
      REDEAL_DIST_DIR: ".next-e2e",
    },
  },
});
