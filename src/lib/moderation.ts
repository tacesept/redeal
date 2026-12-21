import type { shopStatuses } from "../data/options";

type ShopStatus = (typeof shopStatuses)[number];
export const shopDecisions = {
  PENDING: ["APPROVED", "REJECTED"],
  APPROVED: ["SUSPENDED"],
  REJECTED: [],
  SUSPENDED: ["APPROVED"],
} satisfies Record<ShopStatus, ShopStatus[]>;

export function canReviewShop(current: ShopStatus, next: ShopStatus) {
  return (shopDecisions[current] as readonly ShopStatus[]).includes(next);
}
