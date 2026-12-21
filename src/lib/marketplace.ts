import {
  and,
  desc,
  eq,
  gt,
  ilike,
  inArray,
  isNull,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { products, shops } from "@/db/schema";
import { productCategories } from "@/data/options";
import { townships } from "@/data/townships";
import { uuid } from "./validation";

export const approvedShop = eq(shops.status, "APPROVED");
export const eligibleProduct = and(
  eq(products.status, "ACTIVE"),
  eq(products.needsClassificationCorrection, false),
  gt(products.quantity, 0),
  or(isNull(products.expiresAt), gt(products.expiresAt, sql`now()`)),
);

export const publicListing = and(approvedShop, eligibleProduct);

export async function recordPublicShops(rows: (typeof shops.$inferSelect)[]) {
  const ids = [
    ...new Set(
      rows.filter((row) => !row.firstPublishedAt).map((row) => row.id),
    ),
  ];
  if (ids.length)
    await db
      .update(shops)
      .set({ firstPublishedAt: sql`now()` })
      .where(and(inArray(shops.id, ids), isNull(shops.firstPublishedAt)));
}

export async function recordPublicListings(
  rows: {
    product: typeof products.$inferSelect;
    shop: typeof shops.$inferSelect;
  }[],
) {
  await recordPublicShops(rows.map(({ shop }) => shop));
  const ids = rows
    .filter(({ product }) => !product.firstPublishedAt)
    .map(({ product }) => product.id);
  if (ids.length)
    await db
      .update(products)
      .set({ firstPublishedAt: sql`now()` })
      .where(and(inArray(products.id, ids), isNull(products.firstPublishedAt)));
}

export async function wasPublic(type: "PRODUCT" | "SHOP", id: string) {
  const table = type === "PRODUCT" ? products : shops;
  const [target] = await db
    .select({ firstPublishedAt: table.firstPublishedAt })
    .from(table)
    .where(eq(table.id, id))
    .limit(1);
  return Boolean(target?.firstPublishedAt);
}

export async function marketplace(
  filters: Record<string, string | string[] | undefined>,
) {
  const q = typeof filters.q === "string" ? filters.q.trim().slice(0, 100) : "";
  const township = z.enum(townships).safeParse(filters.township).data;
  const category = z.enum(productCategories).safeParse(filters.category).data;
  const page =
    typeof filters.page === "string" && /^\d+$/.test(filters.page)
      ? Math.min(1000, Math.max(1, Number(filters.page)))
      : 1;
  const pageSize = 12;
  const offset = (page - 1) * pageSize;
  const search = q.replace(/[\\%_]/g, (character) => `\\${character}`);
  const where = and(
    publicListing,
    search ? ilike(products.name, `%${search}%`) : undefined,
    township ? eq(shops.township, township) : undefined,
    category ? eq(products.category, category) : undefined,
  );
  const rows = await listings(where, pageSize + 1, offset);
  const visible = rows.slice(0, pageSize);
  await recordPublicListings(visible);
  return {
    rows: visible,
    q,
    township,
    category,
    page,
    next: rows.length > pageSize && page < 1000,
  };
}

export function listings(where: SQL | undefined, limit: number, offset = 0) {
  return db
    .select({ product: products, shop: shops })
    .from(products)
    .innerJoin(shops, eq(products.shopId, shops.id))
    .where(where)
    .orderBy(desc(products.createdAt), desc(products.id))
    .limit(limit)
    .offset(offset);
}

export async function findPublicProduct(id: string) {
  if (!uuid.safeParse(id).success) return undefined;
  const [row] = await listings(and(publicListing, eq(products.id, id)), 1);
  return row;
}

export async function findPublicShop(id: string) {
  if (!uuid.safeParse(id).success) return undefined;
  const [shop] = await db
    .select()
    .from(shops)
    .where(and(approvedShop, eq(shops.id, id)))
    .limit(1);
  return shop;
}
