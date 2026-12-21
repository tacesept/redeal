export const roles = ["BUYER", "SELLER", "ADMIN"] as const;
export const shopStatuses = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "SUSPENDED",
] as const;
export const productStatuses = [
  "ACTIVE",
  "SOLD_OUT",
  "HIDDEN",
  "REMOVED",
] as const;
export const productTypes = ["FOOD", "GOODS"] as const;
export const reportStatuses = ["PENDING", "RESOLVED", "DISMISSED"] as const;
export const targetTypes = ["PRODUCT", "SHOP"] as const;
export const shopCategories = [
  "Bakery",
  "Restaurant",
  "Supermarket",
  "Grocery",
  "Convenience store",
  "Other",
] as const;
export const productCategories = [
  "Bakery",
  "Prepared food",
  "Snacks",
  "Drinks",
  "Fruits and vegetables",
  "Groceries",
  "Household goods",
  "Personal care",
  "Other",
] as const;
export const reportReasons = [
  "Suspected expired product",
  "Misleading price",
  "Incorrect product information",
  "Fake shop",
  "Incorrect shop location",
  "Inappropriate content",
  "Other",
] as const;

export type Role = (typeof roles)[number];
