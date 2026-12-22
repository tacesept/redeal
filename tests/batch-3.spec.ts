import { expect, test, type Page } from "@playwright/test";
import { createEmailVerificationToken } from "better-auth/api";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { clearTestAuthLimits, testDatabase } from "./test-database";
import { createCredentials } from "../scripts/credentials";
import { e2eAuthSecret, mailLink, mailMessage } from "./test-mail";

const demoPassword = "ReDeal-demo-2026!";
const buyerAddress = "buyer@redeal.test";
const croissant = "/products/20000000-0000-4000-8002-000000000001";
const bakery = "/shops/20000000-0000-4000-8001-000000000001";

test.beforeEach(clearTestAuthLimits);

async function signIn(page: Page, email: string, password = demoPassword) {
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

async function requestReset(page: Page, email: string) {
  await page.goto("/forgot-password");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  const status = page.getByRole("status");
  await expect(status).toContainText("If an account exists for this address");
  return status.innerText();
}

async function signup(page: Page, email: string) {
  await page.getByLabel("Full name").fill("Batch 3 Buyer");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel(/^Password/).fill(demoPassword);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(
    page.getByRole("heading", { name: "Verify your email" }),
  ).toBeVisible();
  const status = page.getByRole("status");
  await expect(status).toContainText("If this address needs verification");
  return status.innerText();
}

test("verification gates buyer permissions and preserves the report destination after resend", async ({
  page,
  baseURL,
}) => {
  const origin = baseURL!;
  const email = `verification-${randomUUID()}@redeal.test`;
  await page.goto(croissant);
  await page.getByRole("link", { name: "Sign in to report product" }).click();
  await page.getByRole("link", { name: "Create an account" }).click();
  const signupNotice = await signup(page, email);
  const original = await mailMessage(email, "Verify your ReDeal email", origin);

  await page.goto("/account");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign out" })).toHaveCount(0);

  await page.goto(`/login?${new URLSearchParams({ returnTo: croissant })}`);
  await signIn(page, email);
  await expect(
    page.getByRole("heading", { name: "Verify your email" }),
  ).toBeVisible();

  const pool = new Pool({ connectionString: testDatabase() });
  try {
    const {
      rows: [account],
    } = await pool.query<{ id: string; email_verified: boolean }>(
      "select id, email_verified from users where email=$1",
      [email],
    );
    expect(account.email_verified).toBe(false);
    // Use Better Auth's own token fixture helper with a past lifetime.
    const expired = new URL(original.link);
    expired.searchParams.set(
      "token",
      await createEmailVerificationToken(e2eAuthSecret, email, undefined, -60, {
        userId: account.id,
      }),
    );
    await page.goto(expired.href);
    await expect(page.getByRole("main").getByRole("alert")).toContainText(
      "invalid or expired",
    );
    await page.getByRole("link", { name: "Request a new link" }).click();
    await expect(
      page.getByRole("heading", { name: "Verify your email" }),
    ).toBeVisible();
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByRole("button", { name: "Send verification email" }).click();
    await expect(page.getByRole("status")).toHaveText(signupNotice);
    const resent = await mailMessage(
      email,
      "Verify your ReDeal email",
      origin,
      original.id,
    );
    await page.goto(resent.link.href);
    await expect(page.getByRole("status")).toHaveText(
      "Email verified. You can now sign in.",
    );
    await signIn(page, email);
    await expect(page).toHaveURL(croissant);
    await page.getByText("Report product", { exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Submit report" }),
    ).toBeVisible();
    expect(
      (
        await pool.query("select email_verified from users where id=$1", [
          account.id,
        ])
      ).rows[0].email_verified,
    ).toBe(true);
  } finally {
    await pool.end();
  }
});

test("signup and password recovery acknowledgements preserve account privacy", async ({
  page,
  baseURL,
}) => {
  const origin = baseURL!;
  const address = `duplicate-${randomUUID()}@redeal.test`;
  const missing = `unknown-${randomUUID()}@redeal.test`;
  const post = (path: string, data: object) =>
    page.request.post(`/api/auth/${path}`, { headers: { origin }, data });
  const registration = {
    email: address,
    password: demoPassword,
    name: "Batch 3 Buyer",
    role: "BUYER",
  };
  const fresh = await post("sign-up/email", registration);
  const duplicate = await post("sign-up/email", registration);
  expect(fresh.status()).toBe(200);
  expect(duplicate.status()).toBe(fresh.status());
  expect(await duplicate.json()).toEqual(await fresh.json());
  expect(fresh.headers()["set-cookie"]).toBeUndefined();
  expect(duplicate.headers()["set-cookie"]).toBeUndefined();

  await page.goto("/register");
  const duplicateNotice = await signup(page, address);
  await page.goto("/register");
  expect(await signup(page, `fresh-${randomUUID()}@redeal.test`)).toBe(
    duplicateNotice,
  );

  const knownApi = await post("request-password-reset", {
    email: address,
    redirectTo: "/reset-password",
  });
  const unknownApi = await post("request-password-reset", {
    email: missing,
    redirectTo: "/reset-password",
  });
  expect(knownApi.status()).toBe(200);
  expect(unknownApi.status()).toBe(knownApi.status());
  expect(await unknownApi.json()).toEqual(await knownApi.json());
  expect(await requestReset(page, missing)).toBe(
    await requestReset(page, address),
  );
  const lastAllowed = await post("request-password-reset", { email: missing });
  expect(lastAllowed.status()).toBe(200);
  const limited = await post("request-password-reset", { email: missing });
  expect(limited.status()).toBe(429);
});

test("an existing unverified account can request verification and sign in", async ({
  page,
  baseURL,
}) => {
  const email = `older-buyer-${randomUUID()}@redeal.test`;
  const pool = new Pool({ connectionString: testDatabase() });
  try {
    await createCredentials(pool, {
      email,
      password: demoPassword,
      name: "Existing Buyer",
      role: "BUYER",
    });
  } finally {
    await pool.end();
  }
  await page.goto("/login");
  await signIn(page, email);
  await expect(
    page.getByRole("heading", { name: "Verify your email" }),
  ).toBeVisible();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByRole("button", { name: "Send verification email" }).click();
  await page.goto(
    (await mailLink(email, "Verify your ReDeal email", baseURL!)).href,
  );
  await signIn(page, email);
  await expect(page).toHaveURL("/account");
});

test("password recovery uses a single-use link and revokes previous sessions", async ({
  page,
  browser,
  baseURL,
}) => {
  const origin = baseURL!;
  const email = `recovery-${randomUUID()}@redeal.test`;
  const newPassword = "Different-demo-password-27!";
  await page.goto("/register");
  await signup(page, email);
  await page.goto(
    (await mailLink(email, "Verify your ReDeal email", origin)).href,
  );
  await signIn(page, email);
  await expect(page).toHaveURL("/account");

  const recovery = await browser.newPage({ baseURL });
  try {
    await requestReset(recovery, email);
    const link = await mailLink(email, "Reset your ReDeal password", origin);
    await recovery.goto(link.href);
    await expect(
      recovery.getByRole("heading", { name: "Reset password" }),
    ).toBeVisible();
    await recovery.getByLabel("New password").fill(newPassword);
    await recovery.getByLabel("Confirm password").fill(demoPassword);
    await recovery.getByRole("button", { name: "Reset password" }).click();
    await expect(recovery.getByRole("main").getByRole("alert")).toHaveText(
      "The passwords do not match.",
    );
    await recovery.getByLabel("Confirm password").fill(newPassword);
    await recovery.getByRole("button", { name: "Reset password" }).click();
    await expect(recovery.getByRole("status")).toContainText(
      "Password updated",
    );

    await page.goto("/account");
    await expect(page).toHaveURL("/login");
    await signIn(page, email);
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
      "The email or password is incorrect.",
    );
    await signIn(page, email, newPassword);
    await expect(page).toHaveURL("/account");

    const token = link.pathname.split("/").at(-1);
    const reused = await recovery.request.post("/api/auth/reset-password", {
      headers: { origin },
      data: { token, newPassword: demoPassword },
    });
    expect(reused.status()).toBe(400);
    expect((await reused.json()).code).toBe("INVALID_TOKEN");

    await recovery.goto(link.href);
    await expect(recovery.getByRole("main").getByRole("alert")).toContainText(
      "invalid or expired",
    );
    const invalid = new URL(
      "/api/auth/reset-password/invalid-test-token",
      origin,
    );
    invalid.searchParams.set("callbackURL", "/reset-password");
    await recovery.goto(invalid.href);
    await expect(recovery.getByRole("main").getByRole("alert")).toContainText(
      "invalid or expired",
    );
  } finally {
    await recovery.close();
  }
});

for (const item of [
  { title: "product", path: croissant, kind: "product" },
  { title: "shop", path: bakery, kind: "shop" },
  { title: "previously public sold-out product", path: null, kind: "product" },
]) {
  test(`guest can return to a reportable ${item.title} after signing in`, async ({
    page,
  }) => {
    let path = item.path;
    if (!path) {
      const pool = new Pool({ connectionString: testDatabase() });
      try {
        const {
          rows: [listing],
        } = await pool.query<{ id: string }>(
          `
          insert into products (shop_id, name, description, category, type, photo, original_price, discounted_price, quantity)
          select shop_id, 'Return path fixture', '', 'Household goods', 'GOODS', photo, 10000, 7500, 2
          from products where id = $1
          returning id`,
          [croissant.split("/").at(-1)],
        );
        path = `/products/${listing.id}`;
        await page.goto(path);
        await expect(
          page.getByRole("link", { name: "Get Directions" }),
        ).toBeVisible();
        await pool.query(
          "update products set status='SOLD_OUT', quantity=0 where id=$1",
          [listing.id],
        );
      } finally {
        await pool.end();
      }
    }
    await page.goto(path);
    await page
      .getByRole("link", { name: `Sign in to report ${item.kind}` })
      .click();
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    await signIn(page, buyerAddress);
    await expect(page).toHaveURL(path);
    if (!item.path)
      await expect(
        page.getByRole("heading", { name: "This page is unavailable" }),
      ).toBeVisible();
    await page.getByText(`Report ${item.kind}`, { exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Submit report" }),
    ).toBeVisible();
  });
}

test("login uses a role-appropriate destination when there is no authorized return path", async ({
  browser,
  baseURL,
}) => {
  for (const [email, returnTo, destination] of [
    [buyerAddress, "https://outside.invalid/products/123", "/account"],
    [buyerAddress, "//outside.invalid", "/account"],
    [buyerAddress, "/admin/users", "/account"],
    ["seller@redeal.test", croissant, "/seller"],
    ["admin@redeal.test", croissant, "/admin"],
  ]) {
    const page = await browser.newPage({ baseURL });
    try {
      await page.goto(`/login?${new URLSearchParams({ returnTo })}`);
      await signIn(page, email);
      await expect(page).toHaveURL(destination);
    } finally {
      await page.close();
    }
  }
});
