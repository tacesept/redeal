import { expect, test, type Page } from "@playwright/test";
import { Pool } from "pg";
import { clearTestAuthLimits, testDatabase } from "./test-database";
import { mailLink } from "./test-mail";
import { toYangonInput } from "../src/lib/utils";

test.beforeAll(clearTestAuthLimits);

const demoPassword = "ReDeal-demo-2026!";
const bakeryShop = "/shops/20000000-0000-4000-8001-000000000001";
const croissant = "/products/20000000-0000-4000-8002-000000000001";
const expired = "/products/20000000-0000-4000-8002-000000000010";
const soldOut = "/products/20000000-0000-4000-8002-000000000011";

async function register(page: Page, email: string, seller = false) {
  await page.goto(seller ? "/register?role=seller" : "/register");
  await page
    .getByLabel(seller ? "Owner name" : "Full name")
    .fill(seller ? "Test Shop Owner" : "Test Buyer");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(demoPassword);
  const submitted = page.waitForRequest((request) =>
    new URL(request.url()).pathname.endsWith("/sign-up/email"),
  );
  await page.getByRole("button", { name: "Create account" }).click();
  expect((await submitted).method()).toBe("POST");
  expect(new URL((await submitted).url()).searchParams.has("password")).toBe(
    false,
  );
  await expect(
    page.getByRole("heading", { name: "Verify your email" }),
  ).toBeVisible();
  const link = await mailLink(
    email,
    "Verify your ReDeal email",
    new URL(page.url()).origin,
  );
  await page.goto(link.href);
  await expect(page.getByRole("status")).toHaveText(
    "Email verified. You can now sign in.",
  );
  await login(page, email);
  if (seller) await page.getByRole("link", { name: "Register shop" }).click();
}

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(demoPassword);
  const submitted = page.waitForRequest((request) =>
    new URL(request.url()).pathname.endsWith("/sign-in/email"),
  );
  await page.getByRole("button", { name: "Sign in" }).click();
  expect((await submitted).method()).toBe("POST");
  expect(new URL((await submitted).url()).searchParams.has("password")).toBe(
    false,
  );
  await expect(page).not.toHaveURL(/\/login(?:[?#]|$)/);
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  expect(new URL(page.url()).searchParams.has("password")).toBe(false);
}

function acceptNextDialog(page: Page) {
  page.once("dialog", (dialog) => dialog.accept());
}

async function unavailable(page: Page, path: string) {
  await page.goto(path);
  await expect(
    page.getByRole("heading", { name: "This page is unavailable" }),
  ).toBeVisible();
}

test("seller, buyer, and admin complete the listing and moderation workflow", async ({
  browser,
}, info) => {
  const suffix = `${Date.now()}-${info.retry}`;
  const shopName = `Test Yangon Shop ${suffix}`;
  const productName = `Test Croissant Pack ${suffix}`;
  const seller = await browser.newPage({
    baseURL: info.project.use.baseURL,
  });
  const admin = await browser.newPage({
    baseURL: info.project.use.baseURL,
  });
  const buyer = await browser.newPage({
    baseURL: info.project.use.baseURL,
  });
  const otherSeller = await browser.newPage({
    baseURL: info.project.use.baseURL,
  });

  for (const page of [seller, admin, buyer, otherSeller])
    page.setDefaultTimeout(15_000);

  try {
    await register(seller, `seller-${suffix}@redeal.test`, true);
    await expect(
      seller.getByRole("heading", { name: "Register your shop" }),
    ).toBeVisible();
    await seller.getByLabel("Shop name").fill(shopName);
    await seller.getByLabel("Shop category").selectOption("Bakery");
    await seller.getByLabel("Contact phone").fill("09 000 000 111");
    await seller
      .getByLabel("Shop description")
      .fill("A test bakery with in-person pickup.");
    await seller.getByLabel("Township").selectOption("Sanchaung");
    await seller.getByLabel("Full address").fill("12 Demo Street");
    await seller.getByLabel("Latitude").fill("16.8028");
    await seller.getByLabel("Longitude").fill("96.1309");
    await expect(
      seller.getByRole("link", { name: "Preview pin" }),
    ).toBeVisible();
    await seller.getByLabel("Shop photo").setInputFiles("public/demo/shop.jpg");
    await seller.getByRole("button", { name: "Submit for review" }).click();
    await expect(
      seller.getByRole("heading", { name: "Shop verification" }),
    ).toBeVisible();
    await expect(seller.getByText("pending", { exact: true })).toBeVisible();
    await seller.goto("/seller/products/new");
    await expect(
      seller.getByRole("heading", { name: "Shop approval required" }),
    ).toBeVisible();
    await unavailable(seller, "/admin/shops");

    await login(admin, "admin@redeal.test");
    await admin.goto("/admin/shops?status=PENDING");
    await admin.getByRole("link", { name: shopName }).click();
    await expect(admin).toHaveURL(/\/admin\/shops\/[0-9a-f-]+$/);
    const adminShop = new URL(admin.url()).pathname;
    await admin
      .getByRole("combobox", { name: /^Decision/ })
      .selectOption("REJECTED");
    await admin
      .getByRole("textbox", { name: /^Reason Required/ })
      .fill("Please confirm the full street address.");
    acceptNextDialog(admin);
    await admin.getByRole("button", { name: "Save decision" }).click();
    await expect(
      admin.locator(".page-heading").getByText("rejected", { exact: true }),
    ).toBeVisible();

    await seller.goto("/seller/settings");
    await expect(
      seller.getByText("Please confirm the full street address."),
    ).toBeVisible();
    await seller
      .getByLabel("Full address")
      .fill("12 Demo Street, ground floor");
    await seller.getByRole("button", { name: "Resubmit for review" }).click();
    await expect(seller.getByText("pending", { exact: true })).toBeVisible();

    await admin.goto(adminShop);
    await admin
      .getByRole("combobox", { name: /^Decision/ })
      .selectOption("APPROVED");
    acceptNextDialog(admin);
    await admin.getByRole("button", { name: "Save decision" }).click();
    await expect(
      admin.locator(".page-heading").getByText("approved", { exact: true }),
    ).toBeVisible();

    await seller.goto("/seller/products/new");
    await seller.getByLabel("Product name").fill(productName);
    await seller
      .getByRole("combobox", { name: /^Category/ })
      .selectOption("Bakery");
    await seller
      .getByLabel("Description", { exact: true })
      .fill("Freshly baked croissants.");
    await seller.getByLabel("Original price (MMK)").fill("15000");
    await seller.getByLabel("Discounted price (MMK)").fill("9000");
    await seller.getByLabel("Available quantity").fill("5");
    await seller
      .getByLabel("Expiry date and time (Yangon)")
      .fill(toYangonInput(new Date(Date.now() + 3_600_000 * 24)));
    await seller
      .getByLabel("Product photo")
      .setInputFiles("public/demo/croissants.jpg");
    await seller.getByRole("button", { name: "Create listing" }).click();
    const listing = seller.getByRole("row").filter({ hasText: productName });
    await expect(listing).toBeVisible();
    const editPath = (await listing
      .getByRole("link", { name: "Edit" })
      .getAttribute("href"))!;
    const productPath = editPath.replace("/seller", "").replace("/edit", "");
    await listing.getByRole("link", { name: "Edit" }).click();
    await seller.getByLabel("Available quantity").fill("4");
    await seller.getByRole("button", { name: "Save listing" }).click();
    await expect(
      seller.getByRole("heading", { name: "Manage products" }),
    ).toBeVisible();

    await login(otherSeller, "seller2@redeal.test");
    await unavailable(otherSeller, editPath);

    const buyerEmail = `buyer-${suffix}@redeal.test`;
    await register(buyer, buyerEmail);
    await expect(
      buyer.getByRole("heading", { name: "My profile" }),
    ).toBeVisible();
    await buyer.getByLabel("Full name").fill("Updated Buyer");
    await buyer.getByRole("button", { name: "Save profile" }).click();
    await expect(buyer.getByText("Profile updated.")).toBeVisible();
    await buyer.getByRole("button", { name: "Sign out" }).click();
    await expect(buyer.getByRole("link", { name: "Sign in" })).toBeVisible();
    await login(buyer, buyerEmail);
    await unavailable(buyer, "/seller/products/new");
    await unavailable(buyer, "/admin/reports");

    await buyer.goto("/");
    await buyer.getByLabel("Search deals").fill(productName);
    await buyer.getByLabel("Township").selectOption("Sanchaung");
    await buyer.getByLabel("Category").selectOption("Bakery");
    await buyer.getByRole("button", { name: "Find deals" }).click();
    await expect(buyer.getByRole("link", { name: productName })).toBeVisible();
    await buyer.getByRole("link", { name: productName }).click();
    await expect(buyer.getByText("40% OFF")).toBeVisible();
    await expect(buyer.getByText("4 available")).toBeVisible();
    const photo = await buyer
      .getByRole("img", { name: productName })
      .getAttribute("src");
    const photoUrl = new URL(photo!, info.project.use.baseURL);
    expect(photoUrl.origin).toBe(info.project.use.baseURL);
    expect(photoUrl.pathname).toBe(
      `/api/photos/product/${productPath.split("/").pop()}`,
    );
    const photoResponse = await buyer.request.get(photo!);
    expect(photoResponse.status()).toBe(200);
    expect(photoResponse.headers()["content-type"]).toBe("image/webp");
    await expect(
      buyer.getByRole("link", { name: "Get Directions" }),
    ).toHaveAttribute(
      "href",
      "https://www.google.com/maps/dir/?api=1&destination=16.8028,96.1309",
    );

    await buyer.getByText("Report product", { exact: true }).click();
    await buyer.getByLabel("Reason").selectOption("Misleading price");
    await buyer.getByRole("button", { name: "Submit report" }).click();
    await expect(buyer.getByText("Report submitted for review.")).toBeVisible();
    await buyer.getByRole("button", { name: "Submit report" }).click();
    await expect(
      buyer.getByText("You already have a pending report for this item."),
    ).toBeVisible();

    await buyer.getByRole("link", { name: shopName }).click();
    await expect(buyer).toHaveURL(/\/shops\/[0-9a-f-]+$/);
    const shopPath = new URL(buyer.url()).pathname;
    await buyer.getByText("Report shop", { exact: true }).click();
    await buyer.getByLabel("Reason").selectOption("Incorrect shop location");
    await buyer.getByRole("button", { name: "Submit report" }).click();
    await expect(buyer.getByText("Report submitted for review.")).toBeVisible();

    await admin.goto("/admin/reports?status=PENDING");
    await admin.getByRole("link", { name: productName }).click();
    await admin
      .getByRole("combobox", { name: /^Decision/ })
      .selectOption("RESOLVED");
    await admin
      .getByLabel("Resolution note (optional)")
      .fill("Price reviewed by admin.");
    acceptNextDialog(admin);
    await admin.getByRole("button", { name: "Save report decision" }).click();
    await expect(admin.getByText("resolved", { exact: true })).toBeVisible();

    await admin.goto("/admin/reports?status=PENDING");
    await admin.getByRole("link", { name: shopName }).click();
    await admin
      .getByRole("combobox", { name: /^Decision/ })
      .selectOption("DISMISSED");
    acceptNextDialog(admin);
    await admin.getByRole("button", { name: "Save report decision" }).click();
    await expect(admin.getByText("dismissed", { exact: true })).toBeVisible();
    await buyer.goto("/account/reports");
    await expect(buyer.getByText("Price reviewed by admin.")).toBeVisible();
    await expect(buyer.getByText("dismissed", { exact: true })).toBeVisible();
    await expect(buyer.getByText("Butter croissant box")).toHaveCount(0);

    await seller.goto(editPath);
    await seller.getByLabel("Available quantity").fill("0");
    await seller.getByRole("button", { name: "Save listing" }).click();
    await expect(seller.getByText("sold out", { exact: true })).toBeVisible();
    await unavailable(buyer, productPath);
    await seller.goto(editPath);
    await seller.getByLabel("Available quantity").fill("2");
    await seller.getByRole("button", { name: "Save listing" }).click();
    await expect(listing.getByText("active", { exact: true })).toBeVisible();

    await admin.goto(adminShop);
    await admin
      .getByRole("combobox", { name: /^Decision/ })
      .selectOption("SUSPENDED");
    await admin
      .getByRole("textbox", { name: /^Reason Required/ })
      .fill("Temporary suspension for review.");
    await admin
      .getByRole("checkbox", {
        name: "Require seller corrections before restoration",
      })
      .uncheck();
    acceptNextDialog(admin);
    await admin.getByRole("button", { name: "Save decision" }).click();
    await expect(
      admin.locator(".page-heading").getByText("suspended", { exact: true }),
    ).toBeVisible();
    await unavailable(buyer, productPath);
    await unavailable(buyer, shopPath);
    await buyer.goto(`/?q=${encodeURIComponent(productName)}`);
    await expect(
      buyer.getByRole("heading", { name: "No deals found" }),
    ).toBeVisible();

    await admin
      .getByRole("combobox", { name: /^Decision/ })
      .selectOption("APPROVED");
    acceptNextDialog(admin);
    await admin.getByRole("button", { name: "Save decision" }).click();
    await expect(
      admin.locator(".page-heading").getByText("approved", { exact: true }),
    ).toBeVisible();
    await buyer.goto(productPath);
    await expect(
      buyer.getByRole("heading", { name: productName }),
    ).toBeVisible();

    await admin.goto("/admin/products");
    const moderated = admin.getByRole("row").filter({ hasText: productName });
    await moderated.getByText("Hide listing", { exact: true }).click();
    acceptNextDialog(admin);
    await moderated.getByRole("button", { name: "Hide product" }).click();
    await expect(moderated.getByText("hidden", { exact: true })).toBeVisible();
    await unavailable(buyer, productPath);

    await seller.goto(editPath);
    await seller.getByLabel("Available quantity").fill("3");
    await seller.getByRole("button", { name: "Save listing" }).click();
    await expect(listing.getByText("hidden", { exact: true })).toBeVisible();
    acceptNextDialog(seller);
    await listing.getByRole("button", { name: "Remove", exact: true }).click();
    await expect(listing.getByText("removed", { exact: true })).toBeVisible();
    await unavailable(buyer, productPath);

    await seller.goto("/seller/settings");
    await seller.getByLabel("Full address").fill("16 Demo Street");
    await seller.getByRole("button", { name: "Save shop" }).click();
    await expect(seller.getByText("pending", { exact: true })).toBeVisible();
  } finally {
    await Promise.all([
      seller.close(),
      admin.close(),
      buyer.close(),
      otherSeller.close(),
    ]);
  }
});

test("public marketplace protects expired, sold-out and pending listings on mobile", async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({
    baseURL,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const pool = new Pool({ connectionString: testDatabase() });
  const goods = "/products/20000000-0000-4000-8002-000000000012";
  const pendingShop = "/shops/20000000-0000-4000-8001-000000000004";
  try {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /Good finds/ }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Butter croissant box" }),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
    await expect(
      page.getByRole("link", { name: "Yesterday’s pastry selection" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("link", { name: "Sold-out lunch bowl" }),
    ).toHaveCount(0);
    await unavailable(page, expired);
    await unavailable(page, soldOut);
    await unavailable(page, pendingShop);
    await page.goto(croissant);
    await expect(
      page.getByRole("link", { name: "Sign in to report product" }),
    ).toBeVisible();
    await page.goto(bakeryShop);
    await expect(
      page.getByRole("heading", { name: "Pocket Oven Bakery" }),
    ).toBeVisible();
    await page.goto(goods);
    await expect(
      page.getByRole("heading", { name: "Reusable produce tote" }),
    ).toBeVisible();
    await pool.query(
      "update products set expires_at = now() - interval '1 minute' where id = $1",
      [goods.split("/").pop()],
    );
    await unavailable(page, goods);
    await page.goto("/?q=Reusable+produce+tote");
    await expect(
      page.getByRole("heading", { name: "No deals found" }),
    ).toBeVisible();
  } finally {
    await pool.query("update products set expires_at = null where id = $1", [
      goods.split("/").pop(),
    ]);
    await pool.end();
    await page.close();
  }
});

test("public account registration rejects the administrator role", async ({
  request,
  baseURL,
}) => {
  const response = await request.post("/api/auth/sign-up/email", {
    headers: { origin: baseURL! },
    data: {
      name: "Registration Test",
      email: `invalid-admin-${Date.now()}@redeal.test`,
      password: demoPassword,
      role: "ADMIN",
    },
  });
  expect(response.status()).toBe(400);
});

test("credential forms fail closed without JavaScript", async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({ baseURL, javaScriptEnabled: false });
  try {
    for (const path of ["/login", "/register", "/register?role=seller"]) {
      await page.goto(path);
      const form = page.locator("form");
      const button = form.getByRole("button");
      await expect(form).toHaveAttribute("method", "post");
      await expect(form.getByLabel("Password")).toBeDisabled();
      await expect(button).toBeDisabled();
      const box = (await button.boundingBox())!;
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await expect(page).toHaveURL(new URL(path, baseURL).href);
      expect(
        await form.evaluate((element) =>
          Array.from(new FormData(element as HTMLFormElement).keys()),
        ),
      ).toEqual([]);
    }
  } finally {
    await page.close();
  }
});

test("suspended shops recover through review of the current correction revision", async ({
  browser,
  baseURL,
}) => {
  const buyer = await browser.newPage({ baseURL });
  const admin = await browser.newPage({ baseURL });
  const seller = await browser.newPage({ baseURL });
  const pool = new Pool({ connectionString: testDatabase() });
  const shopId = "20000000-0000-4000-8001-000000000002";
  const shopName = "Green Corner Grocer";
  const shopPath = `/shops/${shopId}`;
  const reviewPath = `/admin/shops/${shopId}`;
  const note = `Incorrect location follow-up ${Date.now()}`;

  try {
    const { rows: fixtures } = await pool.query<{ id: string; name: string }>(
      `
      INSERT INTO products (shop_id, name, description, category, type, photo,
        original_price, discounted_price, quantity, expires_at, status)
      SELECT $1, name, 'Re-verification test fixture', 'Household goods', 'GOODS',
        '/demo/produce.jpg', 10000, 8000, quantity, expiry, status::product_status
      FROM (VALUES
        ('Recovery eligible', 3, NULL, 'ACTIVE'),
        ('Recovery expired', 3, now() - interval '1 hour', 'ACTIVE'),
        ('Recovery sold out', 0, NULL, 'SOLD_OUT'),
        ('Recovery removed', 3, NULL, 'REMOVED'),
        ('Recovery hidden', 3, NULL, 'HIDDEN')
      ) AS fixture(name, quantity, expiry, status)
      RETURNING id, name`,
      [shopId],
    );
    const eligible = fixtures.find(
      (fixture) => fixture.name === "Recovery eligible",
    )!;

    await login(buyer, "buyer@redeal.test");
    await buyer.goto(shopPath);
    await expect(
      buyer.getByRole("link", { name: eligible.name }).first(),
    ).toBeVisible();
    await buyer.getByText("Report shop", { exact: true }).click();
    await buyer.getByLabel("Reason").selectOption("Incorrect shop location");
    await buyer.getByLabel("Explanation (optional)").fill(note);
    await buyer.getByRole("button", { name: "Submit report" }).click();
    await expect(buyer.getByText("Report submitted for review.")).toBeVisible();

    await login(admin, "admin@redeal.test");
    await admin.goto("/admin/reports?status=PENDING");
    await admin
      .getByRole("link", { name: shopName, exact: true })
      .first()
      .click();
    await expect(admin.getByText(note)).toBeVisible();
    await admin.getByRole("link", { name: "Review reported shop" }).click();
    await expect(admin).toHaveURL(new URL(reviewPath, baseURL).href);
    await admin
      .getByRole("combobox", { name: /^Decision/ })
      .selectOption("SUSPENDED");
    await admin
      .getByRole("textbox", { name: /^Reason Required/ })
      .fill("Correct the address and map pin.");
    await expect(
      admin.getByRole("checkbox", {
        name: "Require seller corrections before restoration",
      }),
    ).toBeChecked();
    acceptNextDialog(admin);
    await admin.getByRole("button", { name: "Save decision" }).click();
    await expect(
      admin.locator(".page-heading").getByText("suspended", { exact: true }),
    ).toBeVisible();
    await expect(
      admin.getByRole("button", { name: "Save decision", exact: true }),
    ).toHaveCount(0);
    await unavailable(buyer, shopPath);
    await unavailable(buyer, `/products/${eligible.id}`);
    await unavailable(buyer, reviewPath);

    await login(seller, "seller2@redeal.test");
    await expect(
      seller.getByText("Correct the address and map pin."),
    ).toBeVisible();
    await unavailable(seller, reviewPath);
    await seller.goto("/seller/products/new");
    await expect(
      seller.getByRole("heading", { name: "Shop approval required" }),
    ).toBeVisible();

    async function submitCorrection(
      address: string,
      latitude: string,
      longitude: string,
    ) {
      await seller.goto("/seller/settings");
      await seller.getByLabel("Full address").fill(address);
      await seller.getByLabel("Latitude").fill(latitude);
      await seller.getByLabel("Longitude").fill(longitude);
      await seller
        .getByLabel("Explanation of corrections (optional)")
        .fill("Updated the pickup address and entrance pin.");
      await seller
        .getByRole("button", { name: "Submit for re-verification" })
        .click();
      await expect(seller).toHaveURL(new URL("/seller", baseURL).href);
      await expect(
        seller.getByText("Awaiting re-verification", { exact: true }),
      ).toBeVisible();
      await expect(
        seller.getByText("suspended", { exact: true }),
      ).toBeVisible();
    }

    await submitCorrection("8 Test Market Lane", "16.824", "96.129");
    await unavailable(buyer, shopPath);
    await unavailable(buyer, `/products/${eligible.id}`);
    await admin.goto("/admin/shops?status=AWAITING_REVIEW");
    await admin.getByRole("link", { name: shopName, exact: true }).click();
    await expect(admin.getByText("8 Test Market Lane, Kamayut")).toBeVisible();
    await expect(
      admin.getByText("Updated the pickup address and entrance pin."),
    ).toBeVisible();
    await admin
      .getByRole("combobox", { name: /^Correction decision/ })
      .selectOption("REJECTED");
    await admin
      .getByLabel("Response to seller")
      .fill("Use the pickup entrance number.");
    acceptNextDialog(admin);
    await admin
      .getByRole("button", { name: "Save correction decision" })
      .click();
    await expect(
      admin
        .locator(".page-heading")
        .getByText("Corrections rejected", { exact: true }),
    ).toBeVisible();
    await seller.goto("/seller");
    await expect(
      seller.getByText("Corrections rejected", { exact: true }),
    ).toBeVisible();
    await expect(
      seller.getByText("Use the pickup entrance number."),
    ).toBeVisible();
    await expect(
      seller.getByText("Correct the address and map pin."),
    ).toBeVisible();

    await submitCorrection("10 Test Market Lane", "16.825", "96.13");
    await admin.goto(reviewPath);
    await admin
      .getByRole("combobox", { name: /^Correction decision/ })
      .selectOption("APPROVED");
    await submitCorrection("12 Test Market Lane", "16.826", "96.131");
    acceptNextDialog(admin);
    await admin
      .getByRole("button", { name: "Save correction decision" })
      .click();
    await expect(admin.locator("main").getByRole("alert")).toContainText(
      "The request changed",
    );
    await unavailable(buyer, `/products/${eligible.id}`);

    await admin.reload();
    await expect(admin.getByText("12 Test Market Lane, Kamayut")).toBeVisible();
    await admin
      .getByRole("combobox", { name: /^Correction decision/ })
      .selectOption("APPROVED");
    await admin
      .getByLabel("Response to seller")
      .fill("The updated map pin matches the address.");
    acceptNextDialog(admin);
    await admin
      .getByRole("button", { name: "Save correction decision" })
      .click();
    await expect(
      admin.locator(".page-heading").getByText("approved", { exact: true }),
    ).toBeVisible();
    await expect(
      admin.getByRole("heading", { name: "Moderation history" }),
    ).toBeVisible();
    await expect(
      admin.getByText("Use the pickup entrance number."),
    ).toBeVisible();
    await seller.goto("/seller");
    await expect(
      seller.getByText("The updated map pin matches the address."),
    ).toBeVisible();

    await buyer.goto(`/products/${eligible.id}`);
    await expect(
      buyer.getByRole("heading", { name: eligible.name }),
    ).toBeVisible();
    await expect(
      buyer.getByRole("link", { name: "Get Directions" }),
    ).toHaveAttribute(
      "href",
      "https://www.google.com/maps/dir/?api=1&destination=16.826,96.131",
    );
    for (const fixture of fixtures.filter((item) => item.id !== eligible.id)) {
      await unavailable(buyer, `/products/${fixture.id}`);
    }

    const { rows: events } = await pool.query<{
      action: string;
      note: string;
      admin_id: string;
      created_at: Date;
    }>(
      `SELECT action, note, admin_id, created_at FROM moderation_events
       WHERE shop_id = $1 AND action IN ('SUSPENDED', 'CORRECTIONS_REJECTED', 'CORRECTIONS_APPROVED')
       ORDER BY created_at DESC LIMIT 3`,
      [shopId],
    );
    expect(events.map((event) => event.action)).toEqual([
      "CORRECTIONS_APPROVED",
      "CORRECTIONS_REJECTED",
      "SUSPENDED",
    ]);
    expect(events.map((event) => event.note)).toEqual([
      "The updated map pin matches the address.",
      "Use the pickup entrance number.",
      "Correct the address and map pin.",
    ]);
    expect(
      events.every(
        (event) => event.admin_id && event.created_at instanceof Date,
      ),
    ).toBe(true);
  } finally {
    await Promise.all([
      buyer.close(),
      admin.close(),
      seller.close(),
      pool.end(),
    ]);
  }
});

test("listing form restricts product types and enforces expiry on the server", async ({
  page,
}) => {
  await login(page, "seller@redeal.test");
  await page.goto("/seller/products/new");
  const product = `Household clearance ${Date.now()}`;
  await page.getByLabel("Product name").fill(product);
  await page
    .getByRole("combobox", { name: /^Category/ })
    .selectOption("Bakery");
  const type = page.getByRole("combobox", { name: /^Product type/ });
  await expect(type).toHaveValue("FOOD");
  await expect(type.locator('option[value="GOODS"]')).toHaveCount(0);
  await page.getByLabel("Original price (MMK)").fill("10000");
  await page.getByLabel("Discounted price (MMK)").fill("6500");
  await page.getByLabel("Available quantity").fill("3");
  await page
    .getByLabel("Product photo")
    .setInputFiles("public/demo/produce.jpg");
  await page.getByRole("button", { name: "Create listing" }).click();
  await expect(page.locator("main").getByRole("alert")).toHaveText(
    "Food requires an expiry date and time.",
  );
  await page
    .getByLabel("Expiry date and time (Yangon)")
    .fill("2020-01-01T12:00");
  await page.getByRole("button", { name: "Create listing" }).click();
  await expect(page.locator("main").getByRole("alert")).toHaveText(
    "The expiry date and time must be in the future.",
  );
  await page
    .getByRole("combobox", { name: /^Category/ })
    .selectOption("Household goods");
  await expect(type).toHaveValue("GOODS");
  await expect(type.locator('option[value="FOOD"]')).toHaveCount(0);
  await page.getByLabel("Expiry date and time (Yangon)").fill("");
  await page.getByRole("button", { name: "Create listing" }).click();
  const row = page.getByRole("row").filter({ hasText: product });
  await expect(row).toBeVisible();
  const edit = (await row
    .getByRole("link", { name: "Edit" })
    .getAttribute("href"))!;
  await page.goto(edit.replace("/seller", "").replace("/edit", ""));
  await expect(page.getByRole("heading", { name: product })).toBeVisible();
  await expect(page.locator("time")).toHaveCount(0);
});

test("a quarantined legacy listing stays unavailable until the seller corrects it", async ({
  page,
}) => {
  const name = `Legacy bakery fixture ${Date.now()}`;
  const pool = new Pool({ connectionString: testDatabase() });
  try {
    const {
      rows: [fixture],
    } = await pool.query<{ id: string }>(
      `
      INSERT INTO products (shop_id, name, description, category, type, photo,
        original_price, discounted_price, quantity, needs_classification_correction)
      VALUES ($1, $2, 'Legacy classification regression', 'Bakery', 'GOODS',
        '/demo/bread.jpg', 10000, 7000, 3, true)
      RETURNING id`,
      ["20000000-0000-4000-8001-000000000001", name],
    );
    const productPath = `/products/${fixture.id}`;
    await unavailable(page, productPath);
    await login(page, "seller@redeal.test");
    await page.goto(`/seller${productPath}/edit`);
    await expect(
      page.getByRole("combobox", { name: /^Product type/ }),
    ).toHaveValue("FOOD");
    await page
      .getByLabel("Expiry date and time (Yangon)")
      .fill(toYangonInput(new Date(Date.now() + 86_400_000)));
    await page.getByRole("button", { name: "Save listing" }).click();
    await expect(
      page.getByRole("heading", { name: "Manage products" }),
    ).toBeVisible();
    await page.goto(productPath);
    await expect(page.getByRole("heading", { name })).toBeVisible();
    await expect(page.locator("time")).toHaveCount(1);
  } finally {
    await pool.end();
  }
});
