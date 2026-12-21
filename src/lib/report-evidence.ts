import type { products, shops } from "@/db/schema";

type Product = typeof products.$inferSelect;
type Shop = typeof shops.$inferSelect;

export function productEvidence(product: Product, shop: Shop) {
  return {
    type: "PRODUCT" as const,
    id: product.id,
    name: product.name,
    description: product.description,
    category: product.category,
    productType: product.type,
    originalPrice: product.originalPrice,
    discountedPrice: product.discountedPrice,
    expiresAt: product.expiresAt?.toISOString() ?? null,
    status: product.status,
    shopId: shop.id,
    shopName: shop.name,
    photo: product.photo,
  };
}

export function shopEvidence(shop: Shop) {
  return {
    type: "SHOP" as const,
    id: shop.id,
    name: shop.name,
    address: shop.address,
    township: shop.township,
    latitude: shop.latitude,
    longitude: shop.longitude,
    status: shop.status,
    photo: shop.photo,
  };
}

export type ReportEvidence =
  ReturnType<typeof productEvidence> | ReturnType<typeof shopEvidence>;
