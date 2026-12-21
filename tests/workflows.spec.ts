import { expect, test, type Page } from "@playwright/test";
import { Pool } from "pg";
import { testDatabase } from "./test-database";
import { toYangonInput } from "../src/lib/utils";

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
  await page.getByRole("button", { name: "Create account" }).click();
}

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(demoPassword);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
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
      .getByLabel("Reason")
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
    expect(photo).toMatch(/^\/api\/images\/.+\.webp$/);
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
    await admin.getByLabel("Reason").fill("Address requires follow-up.");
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
