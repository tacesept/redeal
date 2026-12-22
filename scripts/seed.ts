import "./load-env";
import { verifyPassword } from "better-auth/crypto";
import { and, eq } from "drizzle-orm";
import { db, pool } from "../src/db";
import {
  account,
  moderationEvents,
  products,
  reports,
  shops,
  user,
} from "../src/db/schema";
import { createCredentials } from "./credentials";
import type { Role } from "../src/data/options";

class SeedInputError extends Error {}

const password = "ReDeal-demo-2026!";
const accounts: Array<[string, string, Role]> = [
  ["admin", "Demo Administrator", "ADMIN"],
  ["buyer", "Mya Buyer", "BUYER"],
  ["buyer2", "Nandar Buyer", "BUYER"],
  ["seller", "Thiri Htun", "SELLER"],
  ["seller2", "Min Wai", "SELLER"],
  ["seller3", "Htet Lin", "SELLER"],
  ["seller4", "May Chit", "SELLER"],
];
const stableId = (group: number, index: number) =>
  `20000000-0000-4000-800${group}-${String(index).padStart(12, "0")}`;
const hoursFromNow = (hours: number) =>
  new Date(Date.now() + hours * 3_600_000);

type Shop = typeof shops.$inferInsert;
const fixtures: Array<{ owner: string; shop: Omit<Shop, "ownerId"> }> = [
  {
    owner: "seller",
    shop: {
      id: stableId(1, 1),
      name: "Pocket Oven Bakery",
      category: "Bakery",
      description:
        "Small-batch bread and pastries baked every morning. Ask the counter team for today’s surplus.",
      phone: "09 000 000 101",
      township: "Sanchaung",
      address: "18 Padonmar Street",
      latitude: 16.8028,
      longitude: 96.1309,
      photo: "/demo/bread.jpg",
      status: "APPROVED",
      hours: "Daily, 8 AM–7 PM",
    },
  },
  {
    owner: "seller2",
    shop: {
      id: stableId(1, 2),
      name: "Green Corner Grocer",
      category: "Grocery",
      description:
        "A neighborhood grocer with seasonal fruit, vegetables, and everyday essentials.",
      phone: "09 000 000 102",
      township: "Kamayut",
      address: "22 Hledan Road",
      latitude: 16.8295,
      longitude: 96.1348,
      photo: "/demo/produce.jpg",
      status: "APPROVED",
      hours: "Monday–Saturday, 9 AM–7 PM",
    },
  },
  {
    owner: "seller3",
    shop: {
      id: stableId(1, 3),
      name: "Tea Leaf Café",
      category: "Restaurant",
      description:
        "Yangon lunch bowls and fresh coffee, with select takeaway discounts in the afternoon.",
      phone: "09 000 000 103",
      township: "Yankin",
      address: "12 Kanbe Road",
      latitude: 16.8414,
      longitude: 96.1682,
      photo: "/demo/shop.jpg",
      status: "APPROVED",
      hours: "Daily, 10 AM–6 PM",
    },
  },
  {
    owner: "seller4",
    shop: {
      id: stableId(1, 4),
      name: "Hlaing Pantry",
      category: "Convenience store",
      description: "A neighborhood pantry with snacks and everyday supplies.",
      phone: "09 000 000 104",
      township: "Hlaing",
      address: "31 Insein Road",
      latitude: 16.8401,
      longitude: 96.1221,
      photo: "/demo/shop.jpg",
      status: "PENDING",
    },
  },
];
type Product = typeof products.$inferInsert;
const listings: Array<
  [
    number,
    string,
    Product["category"],
    string,
    number,
    number,
    number,
    number | null,
    string,
  ]
> = [
  [
    1,
    "Butter croissant box",
    "Bakery",
    "croissants",
    12000,
    7200,
    8,
    28,
    "Four flaky butter croissants packed in a takeaway box.",
  ],
  [
    2,
    "Seasonal produce bag",
    "Fruits and vegetables",
    "produce",
    14000,
    8400,
    6,
    36,
    "A mixed bag of seasonal vegetables for home cooking.",
  ],
  [
    3,
    "Ginger chicken rice bowl",
    "Prepared food",
    "rice",
    9500,
    5700,
    5,
    20,
    "A takeaway rice bowl with ginger chicken.",
  ],
  [
    1,
    "Country sourdough loaf",
    "Bakery",
    "bread",
    10500,
    6500,
    4,
    50,
    "A naturally leavened loaf from this morning’s bake.",
  ],
  [
    3,
    "Cold brew coffee",
    "Drinks",
    "coffee",
    6500,
    3900,
    7,
    26,
    "Unsweetened cold brew in a takeaway bottle.",
  ],
  [
    2,
    "Mixed fruit box",
    "Fruits and vegetables",
    "fruit",
    9000,
    5400,
    9,
    44,
    "A ready-to-serve selection of fruit.",
  ],
  [
    1,
    "Chocolate cake slices",
    "Bakery",
    "cake",
    11000,
    6200,
    7,
    28,
    "Two slices of chocolate cake, boxed for pickup.",
  ],
  [
    3,
    "Crunchy garden salad",
    "Prepared food",
    "meal",
    10000,
    6000,
    4,
    22,
    "A crisp salad with greens and a separate dressing.",
  ],
  [
    2,
    "Cold brew concentrate",
    "Groceries",
    "coffee",
    18000,
    12500,
    10,
    120,
    "Coffee concentrate for mixing at home.",
  ],
  [
    1,
    "Yesterday’s pastry selection",
    "Bakery",
    "croissants",
    12000,
    5500,
    6,
    -6,
    "Expired example used for local testing.",
  ],
  [
    3,
    "Sold-out lunch bowl",
    "Prepared food",
    "rice",
    9500,
    4750,
    0,
    24,
    "Sold-out example used for local testing.",
  ],
  [
    2,
    "Reusable produce tote",
    "Household goods",
    "produce",
    7000,
    4000,
    12,
    null,
    "A washable tote for your next grocery trip.",
  ],
];

async function seed() {
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (
    process.env.NODE_ENV === "production" ||
    process.env.VERCEL ||
    process.env.VERCEL_ENV === "production" ||
    process.env.VERCEL_ENV === "preview" ||
    !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
  ) {
    throw new SeedInputError(
      "Demo seed is only available against a local development database.",
    );
  }

  const ids: Record<string, string> = {};
  for (const [key, name, role] of accounts) {
    const email = `${key}@redeal.test`;
    const created = await createCredentials(pool, {
      name,
      email,
      role,
      password,
      verifiedFixture: true,
    });
    if (created) {
      ids[key] = created;
    } else {
      const [existing] = await db
        .select({
          id: user.id,
          role: user.role,
          name: user.name,
          verified: user.emailVerified,
          hash: account.password,
        })
        .from(user)
        .leftJoin(
          account,
          and(
            eq(account.userId, user.id),
            eq(account.providerId, "credential"),
          ),
        )
        .where(eq(user.email, email))
        .limit(1);
      if (!existing || existing.role !== role)
        throw new SeedInputError(`Demo account conflict for ${email}.`);
      if (!existing.verified) {
        if (
          existing.name !== name ||
          !existing.hash ||
          !(await verifyPassword({ hash: existing.hash, password }))
        ) {
          throw new SeedInputError(
            `Unverified demo account conflict for ${email}.`,
          );
        }
        await db
          .update(user)
          .set({ emailVerified: true })
          .where(eq(user.id, existing.id));
      }
      ids[key] = existing.id;
    }
  }

  await db.transaction(async (tx) => {
    for (const [index, { owner, shop }] of fixtures.entries()) {
      await tx
        .insert(shops)
        .values({
          ...shop,
          ownerId: ids[owner],
          ...(shop.status === "APPROVED" && {
            reviewedBy: ids.admin,
            reviewedAt: new Date(),
          }),
        })
        .onConflictDoNothing({ target: shops.id });
      if (shop.status === "APPROVED")
        await tx
          .insert(moderationEvents)
          .values({
            id: stableId(4, index + 1),
            adminId: ids.admin,
            shopId: shop.id,
            action: "APPROVED",
            note: "Demo shop information reviewed.",
          })
          .onConflictDoNothing();
    }

    // Give the featured food listings the newest timestamps while retaining their order.
    for (const [
      index,
      [
        shop,
        name,
        category,
        photo,
        originalPrice,
        discountedPrice,
        quantity,
        expiry,
        description,
      ],
    ] of listings.entries()) {
      const expiresAt = expiry === null ? null : hoursFromNow(expiry);
      await tx
        .insert(products)
        .values({
          id: stableId(2, index + 1),
          shopId: stableId(1, shop),
          name,
          description,
          category,
          photo: `/demo/${photo}.jpg`,
          type: expiry === null ? "GOODS" : "FOOD",
          originalPrice,
          discountedPrice,
          quantity,
          expiresAt,
          status: quantity > 0 ? "ACTIVE" : "SOLD_OUT",
          createdAt: new Date(Date.now() - index * 60_000),
        })
        .onConflictDoUpdate({
          target: products.id,
          set: { expiresAt, updatedAt: new Date() },
        });
    }

    await tx
      .insert(reports)
      .values([
        {
          id: stableId(3, 1),
          reporterId: ids.buyer,
          targetType: "PRODUCT",
          productId: stableId(2, 1),
          reason: "Incorrect product information",
          description:
            "Could the shop confirm the number of croissants in the box?",
        },
        {
          id: stableId(3, 2),
          reporterId: ids.buyer2,
          targetType: "SHOP",
          shopId: stableId(1, 2),
          reason: "Incorrect shop location",
          description: "Please confirm the street number on the shop listing.",
        },
        {
          id: stableId(3, 3),
          reporterId: ids.buyer,
          targetType: "PRODUCT",
          productId: stableId(2, 11),
          reason: "Other",
          description: "This listing was sold out when I arrived.",
          status: "RESOLVED",
          resolutionNote: "The shop updated the available quantity.",
          reviewedBy: ids.admin,
          resolvedAt: new Date(),
        },
      ])
      .onConflictDoNothing();
  });
  console.log("Demo seed ready. See README.md for local accounts.");
}

seed()
  .catch((error: unknown) => {
    console.error(
      error instanceof SeedInputError
        ? error.message
        : "Seeding failed. Check the local database and migrations.",
    );
    process.exitCode = 1;
  })
  .finally(() => pool.end());
