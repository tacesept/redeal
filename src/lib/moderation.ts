import type { correctionStatuses, shopStatuses } from "../data/options";

type ShopStatus = (typeof shopStatuses)[number];
type ShopDecision = Exclude<ShopStatus, "PENDING">;
type ReviewableShop = {
  status: ShopStatus;
  requiresCorrections: boolean;
  correctionStatus: (typeof correctionStatuses)[number] | null;
};

const shopDecisions: Record<ShopStatus, readonly ShopDecision[]> = {
  PENDING: ["APPROVED", "REJECTED"],
  APPROVED: ["SUSPENDED"],
  REJECTED: [],
  SUSPENDED: ["APPROVED"],
};

export function availableShopDecisions(shop: ReviewableShop) {
  if (
    shop.status === "SUSPENDED" &&
    (shop.requiresCorrections || shop.correctionStatus)
  )
    return [];
  return shopDecisions[shop.status];
}

export function canReviewShop(shop: ReviewableShop, next: ShopStatus) {
  return next !== "PENDING" && availableShopDecisions(shop).includes(next);
}
