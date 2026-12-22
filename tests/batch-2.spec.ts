import { test, expect, type Page } from "@playwright/test";
import { Pool } from "pg";
import { mkdir } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { clearTestAuthLimits, testDatabase } from "./test-database";
import { createCredentials } from "../scripts/credentials";

test.beforeAll(clearTestAuthLimits);

const shop = (number: number) => `20000000-0000-4000-8001-00000000000${number}`;
const productPath = (id: string) => `/products/${id}`;
const shopPath = (id: string) => `/shops/${id}`;
const confirm = (page: Page) =>
  page.once("dialog", (dialog) => dialog.accept());

async function login(page: Page, account: string, origin: string) {
  const result = await page.request.post("/api/auth/sign-in/email", {
    headers: { origin },
    data: { email: `${account}@redeal.test`, password: "ReDeal-demo-2026!" },
  });
  expect(result.ok()).toBe(true);
}

async function loginBuyer(page: Page, pool: Pool, origin: string) {
  const account = `batch2-${randomUUID()}`;
  await createCredentials(pool, {
    email: `${account}@redeal.test`,
    name: "QA Buyer",
    password: "ReDeal-demo-2026!",
    role: "BUYER",
    verifiedFixture: true,
  });
  await login(page, account, origin);
}

async function fixture(
  pool: Pool,
  shopId: string,
  prefix: string,
  photo = "/demo/bread.jpg",
) {
  const name = `${prefix} ${randomUUID().slice(0, 8)}`;
  const {
    rows: [row],
  } = await pool.query<{ id: string }>(
    `insert into products
    (shop_id,name,description,category,type,photo,original_price,discounted_price,quantity)
    values ($1,$2,'Batch 2 browser fixture','Household goods','GOODS',$3,10000,2500,5)
    returning id`,
    [shopId, name, photo],
  );
  return { id: row.id, name };
}

async function unavailable(page: Page) {
  await expect(
    page.getByRole("heading", { name: "This page is unavailable" }),
  ).toBeVisible();
}

async function report(
  page: Page,
  type: "product" | "shop",
  explanation: string,
) {
  const details = page.locator(".report-form");
  await details.getByText(`Report ${type}`, { exact: true }).click();
  await details.getByLabel("Reason").selectOption("Other");
  await details.getByLabel("Explanation (optional)").fill(explanation);
  await details.getByRole("button", { name: "Submit report" }).click();
  await expect(details.getByRole("status")).toHaveText(
    "Report submitted for review.",
  );
  return details;
}

test("browser history and expiry recheck public availability", async ({
  browser,
  baseURL,
}) => {
  const pool = new Pool({ connectionString: testDatabase() });
  const guest = await browser.newPage({ baseURL });
  const shopVisitor = await browser.newPage({ baseURL });
  const admin = await browser.newPage({ baseURL });
  try {
    const suspended = await fixture(pool, shop(3), "Suspension");
    const expiring = await fixture(pool, shop(1), "Expiring");
    const hidden = await fixture(pool, shop(1), "Moderated");
    const valid = await fixture(pool, shop(2), "Valid");

    async function visitThenLeave(id: string) {
      await guest.goto(productPath(id));
      await expect(
        guest.getByRole("link", { name: "Get Directions" }),
      ).toBeVisible();
      await guest.getByRole("link", { name: "Back to deals" }).click();
      await expect(
        guest.getByRole("heading", { name: /Good finds/ }),
      ).toBeVisible();
    }

    await login(admin, "admin", baseURL!);
    await visitThenLeave(suspended.id);
    await shopVisitor.goto(shopPath(shop(3)));
    await expect(
      shopVisitor.getByRole("heading", { name: "Tea Leaf Café" }),
    ).toBeVisible();
    await shopVisitor.getByRole("link", { name: "Back to deals" }).click();
    await expect(
      shopVisitor.getByRole("heading", { name: /Good finds/ }),
    ).toBeVisible();
    await admin.goto(`/admin/shops/${shop(3)}`);
    await admin
      .getByRole("combobox", { name: /^Decision/ })
      .selectOption("SUSPENDED");
    await admin
      .getByRole("textbox", { name: /^Reason Required/ })
      .fill("History regression fixture");
    await admin
      .getByRole("checkbox", { name: /Require seller corrections/ })
      .uncheck();
    confirm(admin);
    await admin.getByRole("button", { name: "Save decision" }).click();
    await expect(
      admin.locator(".page-heading").getByText("suspended", { exact: true }),
    ).toBeVisible();
    await guest.goBack();
    await unavailable(guest);
    await shopVisitor.goBack();
    await unavailable(shopVisitor);
    await expect(
      guest.getByRole("link", { name: "Get Directions" }),
    ).toHaveCount(0);

    await visitThenLeave(expiring.id);
    await pool.query(
      "update products set expires_at = now() - interval '1 second' where id = $1",
      [expiring.id],
    );
    await guest.goBack();
    await unavailable(guest);

    await guest.goto(`/?q=${encodeURIComponent(hidden.name)}`);
    await guest.getByRole("link", { name: hidden.name, exact: true }).click();
    await expect(
      guest.getByRole("heading", { name: hidden.name }),
    ).toBeVisible();
    await admin.goto("/admin/products");
    const hiddenRow = admin.getByRole("row").filter({ hasText: hidden.name });
    await hiddenRow.getByText("Hide listing", { exact: true }).click();
    await hiddenRow
      .getByLabel(/Moderation note/)
      .fill("Hide after initial visit");
    confirm(admin);
    await hiddenRow.getByRole("button", { name: "Hide product" }).click();
    await expect(hiddenRow.getByText("hidden", { exact: true })).toBeVisible();
    await guest.goBack();
    await expect(
      guest.getByRole("heading", { name: "No deals found" }),
    ).toBeVisible();
    await expect(
      guest.getByRole("link", { name: hidden.name, exact: true }),
    ).toHaveCount(0);

    await guest.goto(productPath(valid.id));
    await expect(
      guest.getByRole("heading", { name: valid.name }),
    ).toBeVisible();
    await pool.query(
      "update products set expires_at = now() + interval '3 seconds' where id = $1",
      [valid.id],
    );
    await guest.reload();
    await expect(
      guest.getByRole("heading", { name: valid.name }),
    ).toBeVisible();
    await unavailable(guest);

    const returning = await fixture(pool, shop(2), "Returned tab");
    await guest.goto(productPath(returning.id));
    await expect(
      guest.getByRole("heading", { name: returning.name }),
    ).toBeVisible();
    await pool.query(
      "update products set status='SOLD_OUT', quantity=0 where id=$1",
      [returning.id],
    );
    await guest.evaluate(() =>
      document.dispatchEvent(new Event("visibilitychange")),
    );
    await unavailable(guest);
  } finally {
    await pool.query(
      "update shops set status='APPROVED', reason=null where id=$1",
      [shop(3)],
    );
    await Promise.all([
      guest.close(),
      shopVisitor.close(),
      admin.close(),
      pool.end(),
    ]);
  }
});

test("quick inventory actions reject an older tab", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({ baseURL });
  const seller = await context.newPage();
  const stale = await context.newPage();
  const pool = new Pool({ connectionString: testDatabase() });
  try {
    const product = await fixture(pool, shop(1), "Concurrent stock");
    await login(seller, "seller", baseURL!);
    await stale.goto("/seller/products");
    const staleRow = stale.getByRole("row").filter({ hasText: product.name });
    await expect(
      staleRow.getByRole("cell", { name: "5", exact: true }),
    ).toBeVisible();
    await seller.goto(`/seller${productPath(product.id)}/edit`);
    await seller.getByLabel("Available quantity").fill("12");
    await seller.getByRole("button", { name: "Save listing" }).click();
    await expect(
      seller
        .getByRole("row")
        .filter({ hasText: product.name })
        .getByRole("cell", { name: "12", exact: true }),
    ).toBeVisible();
    await staleRow.getByRole("button", { name: "Mark sold out" }).click();
    await expect(staleRow.getByRole("alert")).toHaveText(
      "This product was updated elsewhere. Refresh the page and try again.",
    );
    await stale.reload();
    await expect(
      staleRow.getByRole("cell", { name: "12", exact: true }),
    ).toBeVisible();
    await staleRow.getByRole("button", { name: "Mark sold out" }).click();
    await expect(staleRow.getByText("sold out", { exact: true })).toBeVisible();
  } finally {
    await Promise.all([context.close(), pool.end()]);
  }
});

test("previously public targets remain reportable, and report details remain private", async ({
  browser,
  baseURL,
}) => {
  const buyer = await browser.newPage({ baseURL });
  const guest = await browser.newPage({ baseURL });
  const pool = new Pool({ connectionString: testDatabase() });
  try {
    const expired = await fixture(pool, shop(2), "Report expired");
    const sold = await fixture(pool, shop(2), "Report sold out");
    const draft = await fixture(pool, shop(4), "Never public");
    await loginBuyer(buyer, pool, baseURL!);
    for (const id of [expired.id, sold.id]) {
      await guest.goto(productPath(id));
      await expect(
        guest.getByRole("link", { name: "Get Directions" }),
      ).toBeVisible();
    }
    await pool.query(
      "update products set expires_at = now() - interval '1 minute' where id = $1",
      [expired.id],
    );
    await pool.query(
      "update products set status='SOLD_OUT',quantity=0 where id = $1",
      [sold.id],
    );
    for (const item of [expired, sold]) {
      await buyer.goto(productPath(item.id));
      await unavailable(buyer);
      const details = await report(
        buyer,
        "product",
        `QA complaint about ${item.name}`,
      );
      await details.getByRole("button", { name: "Submit report" }).click();
      await expect(details.getByRole("alert")).toHaveText(
        "You already have a pending report for this item.",
      );
      await expect(buyer.getByText(item.name, { exact: true })).toHaveCount(0);
      await guest.goto(productPath(item.id));
      await unavailable(guest);
      await expect(
        guest.getByRole("button", { name: "Submit report" }),
      ).toHaveCount(0);
    }
    for (const id of [draft.id, randomUUID()]) {
      await buyer.goto(productPath(id));
      await unavailable(buyer);
      await expect(
        buyer.getByRole("button", { name: "Submit report" }),
      ).toHaveCount(0);
    }
    await guest.goto(`/?q=${encodeURIComponent(expired.name)}`);
    await expect(
      guest.getByRole("heading", { name: "No deals found" }),
    ).toBeVisible();

    await guest.goto(shopPath(shop(2)));
    await expect(
      guest.getByRole("heading", { name: "Green Corner Grocer" }),
    ).toBeVisible();
    await pool.query("update shops set status='SUSPENDED' where id=$1", [
      shop(2),
    ]);
    // A different buyer has no pre-existing pending report for this seeded shop.
    const secondBuyer = await browser.newPage({ baseURL });
    try {
      await loginBuyer(secondBuyer, pool, baseURL!);
      await secondBuyer.goto(shopPath(shop(2)));
      await unavailable(secondBuyer);
      await report(secondBuyer, "shop", "Shop visited before suspension");
      await expect(
        secondBuyer.getByRole("heading", { name: "Green Corner Grocer" }),
      ).toHaveCount(0);
    } finally {
      await secondBuyer.close();
    }
    await pool.query("update shops set status='APPROVED' where id=$1", [
      shop(2),
    ]);
    await buyer.goto("/account/reports");
    await expect(
      buyer.getByRole("cell", { name: expired.name, exact: true }),
    ).toBeVisible();
    await expect(buyer.getByText("Shop visited before suspension")).toHaveCount(
      0,
    );
  } finally {
    await pool.query("update shops set status='APPROVED' where id=$1", [
      shop(2),
    ]);
    await Promise.all([buyer.close(), guest.close(), pool.end()]);
  }
});

test("report snapshots preserve original pricing and address, and photos follow evidence access rules", async ({
  browser,
  baseURL,
}) => {
  const pool = new Pool({ connectionString: testDatabase() });
  const seller = await browser.newPage({ baseURL });
  const buyer = await browser.newPage({ baseURL });
  const admin = await browser.newPage({ baseURL });
  const guest = await browser.newPage({ baseURL });
  const {
    rows: [baseline],
  } = await pool.query<{ address: string }>(
    "select address from shops where id=$1",
    [shop(1)],
  );
  try {
    await login(seller, "seller", baseURL!);
    await loginBuyer(buyer, pool, baseURL!);
    await login(admin, "admin", baseURL!);
    const item = await fixture(pool, shop(1), "Photo evidence");
    const edit = `/seller${productPath(item.id)}/edit`;
    async function replace(photo: string, price?: string) {
      await seller.goto(edit);
      if (price) await seller.getByLabel("Discounted price (MMK)").fill(price);
      await seller
        .getByLabel(/Replace product photo/)
        .setInputFiles(`public/demo/${photo}`);
      await seller.getByRole("button", { name: "Save listing" }).click();
      await expect(
        seller.getByRole("heading", { name: "Manage products" }),
      ).toBeVisible();
      const {
        rows: [row],
      } = await pool.query<{ photo: string }>(
        "select photo from products where id = $1",
        [item.id],
      );
      return row.photo;
    }
    const original = await replace("bread.jpg");
    expect((await guest.request.get(original)).status()).toBe(200);
    await buyer.goto(productPath(item.id));
    await report(buyer, "product", "Observed the original offer");
    const {
      rows: [reported],
    } = await pool.query<{ id: string }>(
      "select id from reports where product_id = $1",
      [item.id],
    );
    const evidenceUrl = `/api/photos/report/${reported.id}`;
    expect((await guest.request.get(evidenceUrl)).status()).toBe(404);
    expect((await seller.request.get(evidenceUrl)).status()).toBe(404);
    expect((await buyer.request.get(evidenceUrl)).status()).toBe(404);
    expect((await admin.request.get(evidenceUrl)).status()).toBe(200);
    await seller.goto(`/admin/reports/${reported.id}`);
    await unavailable(seller);

    const replacement = await replace("croissants.jpg", "4000");
    expect(replacement).not.toBe(original);
    expect((await guest.request.get(original)).status()).toBe(404);
    expect((await admin.request.get(evidenceUrl)).status()).toBe(200);
    await seller.goto(edit);
    await seller.getByLabel(/Replace product photo/).setInputFiles({
      name: "invalid.webp",
      mimeType: "image/webp",
      buffer: Buffer.from("invalid test photo"),
    });
    await seller.getByRole("button", { name: "Save listing" }).click();
    await expect(seller.locator("main").getByRole("alert")).toContainText(
      "Choose a valid JPEG",
    );
    expect((await guest.request.get(replacement)).status()).toBe(200);

    const newest = await replace("produce.jpg");
    await admin.goto(`/admin/reports/${reported.id}`);
    const captured = admin.getByRole("region", {
      name: "Information captured at submission",
    });
    const current = admin.getByRole("region", {
      name: "Current target information",
    });
    await expect(
      captured.getByText("2,500 MMK", { exact: true }),
    ).toBeVisible();
    await expect(current.getByText("4,000 MMK", { exact: true })).toBeVisible();
    await current.getByText("Withdraw photo", { exact: true }).click();
    await current
      .getByLabel("Photo withdrawal reason")
      .fill("Image is inappropriate for public display");
    confirm(admin);
    await current
      .getByRole("button", { name: "Withdraw public photo" })
      .click();
    await expect(current.getByRole("status")).toContainText(
      "Public photo delivery withdrawn",
    );
    expect((await guest.request.get(newest)).status()).toBe(404);
    expect(
      (await guest.request.get(`/api/photos/product/${item.id}`)).status(),
    ).toBe(404);
    expect(
      (
        await admin.request.get(`/api/photos/product/${item.id}?view=private`)
      ).status(),
    ).toBe(200);
    expect(
      (
        await seller.request.get(`/api/photos/product/${item.id}?view=private`)
      ).status(),
    ).toBe(404);
    await guest.goto(productPath(item.id));
    await expect(guest.getByRole("heading", { name: item.name })).toBeVisible();
    const guestPhoto = guest.getByRole("img", { name: item.name });
    await expect(guestPhoto).toHaveClass("photo-placeholder");
    const frame = await guestPhoto.boundingBox();

    await seller.goto(edit);
    await expect(seller.getByRole("img", { name: item.name })).toHaveClass(
      "photo-placeholder",
    );
    await replace("bread.jpg");
    await guest.reload();
    await expect(guestPhoto).toHaveJSProperty("complete", true);
    expect(
      await guestPhoto.evaluate(
        (img) => (img as HTMLImageElement).naturalWidth,
      ),
    ).toBeGreaterThan(0);
    const replacementFrame = await guestPhoto.boundingBox();
    expect(replacementFrame?.width).toBe(frame?.width);
    expect(replacementFrame?.height).toBe(frame?.height);

    const { rows: files } = await pool.query<{ id: string; reference: string }>(
      "select id, reference from photo_files where reference in ($1,$2)",
      [original, replacement],
    );
    const fileId = (ref: string) =>
      files.find((file) => file.reference === ref)!.id;
    await admin.goto("/admin/photos");
    const photoRow = (ref: string) =>
      admin.getByRole("row").filter({
        has: admin.locator(
          `img[src$="/api/photos/file/${fileId(ref)}?view=private"]`,
        ),
      });
    await expect(
      photoRow(original).getByText("in use", { exact: true }),
    ).toBeVisible();
    await expect(
      photoRow(original).getByRole("button", { name: "Remove unused photo" }),
    ).toHaveCount(0);
    confirm(admin);
    await photoRow(replacement)
      .getByRole("button", { name: "Remove unused photo" })
      .click();
    await expect(
      admin.getByRole("row").filter({ hasText: "removed" }).first(),
    ).toBeVisible();
    expect(
      (
        await admin.request.get(
          `/api/photos/file/${fileId(replacement)}?view=private`,
        )
      ).status(),
    ).toBe(404);
    expect((await admin.request.get(evidenceUrl)).status()).toBe(200);

    await buyer.goto(shopPath(shop(1)));
    await report(buyer, "shop", "Original address observed");
    const {
      rows: [shopReport],
    } = await pool.query<{ id: string }>(
      "select id from reports where shop_id = $1 and description = 'Original address observed' order by created_at desc limit 1",
      [shop(1)],
    );
    await seller.goto("/seller/settings");
    await seller.getByLabel("Full address").fill("82 Evidence Review Street");
    await seller.getByRole("button", { name: "Save shop" }).click();
    await expect(seller.getByText("pending", { exact: true })).toBeVisible();
    await admin.goto(`/admin/reports/${shopReport.id}`);
    await expect(
      admin
        .getByRole("region", { name: "Information captured at submission" })
        .getByText(baseline.address, { exact: true }),
    ).toBeVisible();
    await expect(
      admin
        .getByRole("region", { name: "Current target information" })
        .getByText("82 Evidence Review Street", { exact: true }),
    ).toBeVisible();
  } finally {
    await pool.query(
      "update shops set status='APPROVED', address=$2 where id=$1",
      [shop(1), baseline.address],
    );
    await Promise.all([
      buyer.close(),
      guest.close(),
      seller.close(),
      admin.close(),
      pool.end(),
    ]);
  }
});

test("missing, invalid and inaccessible photos preserve desktop and mobile layouts", async ({
  browser,
  page,
  baseURL,
}) => {
  const pool = new Pool({ connectionString: testDatabase() });
  const mobile = await browser.newPage({
    baseURL,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  try {
    const missing = await fixture(
      pool,
      shop(2),
      "Missing photo",
      `/api/images/${randomUUID()}.webp`,
    );
    const filename = `${randomUUID()}.webp`;
    await mkdir(join(process.cwd(), ".uploads", "e2e", filename), {
      recursive: true,
    });
    const broken = await fixture(
      pool,
      shop(2),
      "Storage error photo",
      `/api/images/${filename}`,
    );
    const invalid = await fixture(
      pool,
      shop(2),
      "Invalid photo",
      "/invalid/user-supplied.jpg",
    );
    for (const [item, status] of [
      [missing, 404],
      [broken, 503],
      [invalid, 404],
    ] as const) {
      for (const viewport of [page, mobile]) {
        await viewport.goto(productPath(item.id));
        await expect(
          viewport.getByRole("heading", { name: item.name }),
        ).toBeVisible();
        const placeholder = viewport.getByRole("img", { name: item.name });
        await expect(placeholder).toHaveClass("photo-placeholder");
        const frame = await placeholder.boundingBox();
        expect(frame?.width).toBeGreaterThan(0);
        expect(frame?.height).toBeGreaterThan(0);
        if (viewport === mobile)
          expect(
            await mobile.evaluate(() => document.documentElement.scrollWidth),
          ).toBeLessThanOrEqual(390);
      }
      expect(
        (await page.request.get(`/api/photos/product/${item.id}`)).status(),
      ).toBe(status);
    }
    await mobile.goto(`/?q=${encodeURIComponent(missing.name)}`);
    await expect(mobile.getByRole("img", { name: missing.name })).toHaveClass(
      "photo-placeholder",
    );
  } finally {
    await Promise.all([mobile.close(), pool.end()]);
  }
});
