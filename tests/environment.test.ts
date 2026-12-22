import { describe, expect, it } from "vitest";
import { runtimeEnvironment } from "../src/lib/environment";
import { authPath, safeReportReturn } from "../src/lib/auth-return";

const secret = "yEQsvuEFe7ADtZQ3S9JtcYkM8P0bYqL1n";
const local = {
  NODE_ENV: "production",
  BETTER_AUTH_URL: "http://localhost:3000",
  BETTER_AUTH_SECRET: secret,
  DATABASE_URL: "postgresql://fixture:fixture@127.0.0.1:54329/redeal",
};
const hosted = {
  VERCEL: "1",
  VERCEL_ENV: "preview",
  BETTER_AUTH_URL: "https://preview.redeal.example",
  BETTER_AUTH_SECRET: secret,
  DATABASE_URL:
    "postgresql://fixture:fixture@ep-local-test-pooler.us-east-2.aws.neon.tech/redeal?sslmode=require",
  IMAGE_STORAGE_DRIVER: "blob",
  BLOB_STORE_ID: "store_ExampleId",
  SMTP_HOST: "smtp.redeal.mail",
  EMAIL_FROM: "deals@redeal.mail",
};

describe("runtime configuration", () => {
  it("supports local production builds with HTTP, PostgreSQL and Mailpit", () => {
    expect(runtimeEnvironment(local)).toMatchObject({
      origin: "http://localhost:3000",
      smtp: { host: "127.0.0.1", port: 1025, security: "none" },
    });
  });

  it("accepts hosted Preview or Production with private Blob OIDC or a token", () => {
    expect(runtimeEnvironment(hosted).smtp).toMatchObject({
      port: 587,
      security: "starttls",
    });
    expect(
      runtimeEnvironment({
        ...hosted,
        VERCEL_ENV: "production",
        BLOB_STORE_ID: undefined,
        BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_ExampleId_FixtureTestingOnly",
        SMTP_SECURITY: "tls",
        SMTP_USER: "fixture",
        SMTP_PASSWORD: "fixture",
      }).smtp,
    ).toMatchObject({
      port: 465,
      security: "tls",
      auth: { user: "fixture", pass: "fixture" },
    });
  });

  it.each([
    [{ BETTER_AUTH_SECRET: undefined }, "BETTER_AUTH_SECRET"],
    [
      {
        BETTER_AUTH_SECRET:
          "replace-with-a-random-secret-at-least-32-characters",
      },
      "BETTER_AUTH_SECRET",
    ],
    [{ BETTER_AUTH_SECRET: "a".repeat(40) }, "BETTER_AUTH_SECRET"],
    [{ BETTER_AUTH_URL: "http://preview.redeal.example" }, "BETTER_AUTH_URL"],
    [{ BETTER_AUTH_URL: "http://localhost:3100" }, "BETTER_AUTH_URL"],
    [
      { BETTER_AUTH_URL: "https://preview.redeal.example/api/auth" },
      "BETTER_AUTH_URL",
    ],
    [
      { BETTER_AUTH_URL: "https://admin@preview.redeal.example" },
      "BETTER_AUTH_URL",
    ],
    [
      { BETTER_AUTH_TRUSTED_ORIGINS: "https://outside.invalid" },
      "BETTER_AUTH_TRUSTED_ORIGINS",
    ],
    [{ DATABASE_URL: local.DATABASE_URL }, "DATABASE_URL"],
    [
      { DATABASE_URL: hosted.DATABASE_URL.replace("-pooler", "") },
      "DATABASE_URL",
    ],
    [
      {
        DATABASE_URL: hosted.DATABASE_URL.replace(
          "sslmode=require",
          "sslmode=disable",
        ),
      },
      "DATABASE_URL",
    ],
    [{ IMAGE_STORAGE_DRIVER: "local" }, "IMAGE_STORAGE_DRIVER"],
    [{ BLOB_STORE_ID: undefined }, "Blob storage"],
    [{ BLOB_STORE_ID: "bad-store" }, "BLOB_STORE_ID"],
    [
      { BLOB_STORE_ID: undefined, BLOB_READ_WRITE_TOKEN: "placeholder" },
      "BLOB_READ_WRITE_TOKEN",
    ],
    [{ SMTP_HOST: undefined }, "SMTP_HOST"],
    [{ SMTP_HOST: "127.0.0.1" }, "SMTP_HOST"],
    [{ SMTP_SECURITY: "none" }, "SMTP_SECURITY"],
    [{ EMAIL_FROM: undefined }, "EMAIL_FROM"],
    [{ EMAIL_FROM: "no-reply@redeal.test" }, "EMAIL_FROM"],
    [{ SMTP_USER: "fixture" }, "SMTP_USER and SMTP_PASSWORD"],
  ])(
    "rejects unsafe or incomplete hosted configuration",
    (override, setting) => {
      expect(() => runtimeEnvironment({ ...hosted, ...override })).toThrow(
        setting,
      );
    },
  );

  it("rejects remote email transport in a local test or development environment", () => {
    expect(() =>
      runtimeEnvironment({ ...local, SMTP_HOST: "smtp.redeal.mail" }),
    ).toThrow("SMTP_HOST");
  });
});

describe("report return paths", () => {
  const id = "20000000-0000-4000-8002-000000000001";
  it("accepts only direct product and shop paths", () => {
    expect(safeReportReturn(`/products/${id}`)).toBe(`/products/${id}`);
    expect(safeReportReturn(`/shops/${id}`)).toBe(`/shops/${id}`);
    expect(authPath("/login?verified=1", `/products/${id}`)).toBe(
      `/login?verified=1&returnTo=%2Fproducts%2F${id}`,
    );
  });

  it.each([
    `https://unknown.invalid/products/${id}`,
    `//unknown.invalid/products/${id}`,
    `/%2Fproducts/${id}`,
    `%2fproducts%2f${id}`,
    "/\\unknown.invalid",
    "/login",
    "/admin",
    "/seller/onboarding",
    `/products/${id}?returnTo=/admin`,
    `/products/${id}\n`,
    [`/products/${id}`],
    null,
  ])("rejects unsafe destinations", (path) => {
    expect(safeReportReturn(path)).toBeNull();
    expect(authPath("/login", path)).toBe("/login");
  });
});
