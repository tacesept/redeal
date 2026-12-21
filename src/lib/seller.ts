import { and, desc, eq, getTableColumns, sql } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { products, shops } from "@/db/schema";
import { uuid } from "./validation";

export async function sellerShop(ownerId: string) {
  const [shop] = await db
    .select()
    .from(shops)
    .where(eq(shops.ownerId, ownerId))
    .limit(1);
  return shop;
}

export function sellerListings(shopId: string) {
  return db
    .select({
      ...getTableColumns(products),
      expired: sql<boolean>`coalesce(${products.expiresAt} <= now(), false)`,
    })
    .from(products)
    .where(eq(products.shopId, shopId))
    .orderBy(desc(products.createdAt), desc(products.id));
}

export async function sellerProduct(id: string, ownerId: string) {
  if (!uuid.safeParse(id).success) notFound();
  const [listing] = await db
    .select({ product: products, shop: shops })
    .from(products)
    .innerJoin(shops, eq(products.shopId, shops.id))
    .where(and(eq(products.id, id), eq(shops.ownerId, ownerId)))
    .limit(1);
  if (!listing) notFound();
  return listing;
}
