import {
  and,
  desc,
  eq,
  gt,
  ilike,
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
export const publicListing = and(
  approvedShop,
  eq(products.status, "ACTIVE"),
  gt(products.quantity, 0),
  or(isNull(products.expiresAt), gt(products.expiresAt, sql`now()`)),
);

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
  return {
    rows: rows.slice(0, pageSize),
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
