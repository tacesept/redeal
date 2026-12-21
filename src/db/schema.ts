import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import {
  correctionStatuses,
  productCategories,
  productStatuses,
  productTypes,
  productTypeByCategory,
  reportReasons,
  reportStatuses,
  roles,
  shopCategories,
  shopStatuses,
  targetTypes,
} from "../data/options";
import { townships, yangonBounds } from "../data/townships";
import type { ReportEvidence } from "../lib/report-evidence";
import type { ShopDetails } from "../lib/validation";

export const role = pgEnum("role", roles);
export const shopStatus = pgEnum("shop_status", shopStatuses);
export const correctionStatus = pgEnum(
  "shop_correction_status",
  correctionStatuses,
);
export const productStatus = pgEnum("product_status", productStatuses);
export const productType = pgEnum("product_type", productTypes);
export const reportStatus = pgEnum("report_status", reportStatuses);
export const targetType = pgEnum("target_type", targetTypes);
export const shopCategory = pgEnum("shop_category", shopCategories);
export const productCategory = pgEnum("product_category", productCategories);
export const reportReason = pgEnum("report_reason", reportReasons);
export const township = pgEnum("township", townships);
const time = (name: string) => timestamp(name, { withTimezone: true });
const timestamps = () => ({
  createdAt: time("created_at").defaultNow().notNull(),
  updatedAt: time("updated_at").defaultNow().notNull(),
});

export const user = pgTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  image: text("image"),
  role: role("role").default("BUYER").notNull(),
  ...timestamps(),
});

export const session = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    token: text("token").notNull().unique(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    expiresAt: time("expires_at").notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    ...timestamps(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const account = pgTable(
  "accounts",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: time("access_token_expires_at"),
    refreshTokenExpiresAt: time("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    ...timestamps(),
  },
  (t) => [
    index("accounts_user_idx").on(t.userId),
    uniqueIndex("accounts_provider_identity_idx").on(t.providerId, t.accountId),
  ],
);

export const verification = pgTable(
  "verifications",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: time("expires_at").notNull(),
    ...timestamps(),
  },
  (t) => [index("verifications_identifier_idx").on(t.identifier)],
);

export const rateLimit = pgTable("auth_rate_limits", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

export const shops = pgTable(
  "shops",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerId: text("owner_id")
      .notNull()
      .unique()
      .references(() => user.id),
    name: text("name").notNull(),
    description: text("description").notNull(),
    category: shopCategory("category").notNull(),
    phone: text("phone").notNull(),
    township: township("township").notNull(),
    address: text("address").notNull(),
    latitude: doublePrecision("latitude").notNull(),
    longitude: doublePrecision("longitude").notNull(),
    photo: text("photo").notNull(),
    hours: text("hours"),
    status: shopStatus("status").default("PENDING").notNull(),
    firstPublishedAt: time("first_published_at"),
    requiresCorrections: boolean("requires_corrections")
      .default(false)
      .notNull(),
    correctionStatus: correctionStatus("correction_status"),
    correctionRevision: uuid("correction_revision"),
    proposedCorrection: jsonb("proposed_correction").$type<{
      details: ShopDetails;
      explanation: string | null;
    }>(),
    correctionResponse: text("correction_response"),
    reason: text("reason"),
    reviewedBy: text("reviewed_by").references(() => user.id),
    reviewedAt: time("reviewed_at"),
    ...timestamps(),
  },
  (t) => [
    index("shops_status_idx").on(t.status),
    index("shops_township_idx").on(t.township),
    index("shops_correction_status_idx").on(t.correctionStatus),
    check(
      "shops_correction_state",
      sql`(not ${t.requiresCorrections} or ${t.status} = 'SUSPENDED')
        and ((${t.correctionStatus} is null and ${t.correctionRevision} is null and ${t.proposedCorrection} is null)
          or (${t.status} = 'SUSPENDED' and ${t.correctionStatus} is not null and ${t.correctionRevision} is not null and ${t.proposedCorrection} is not null))
        and (${t.correctionStatus} is distinct from 'REJECTED' or ${t.correctionResponse} is not null)`,
    ),
    check(
      "shops_yangon_coordinates",
      sql`${t.latitude} between ${sql.raw(String(yangonBounds.south))} and ${sql.raw(String(yangonBounds.north))} and ${t.longitude} between ${sql.raw(String(yangonBounds.west))} and ${sql.raw(String(yangonBounds.east))}`,
    ),
  ],
);

function categoriesRequiring(type: "FOOD" | "GOODS") {
  // Drizzle CHECK constraints are DDL and require literals from the static category list.
  return sql.join(
    productCategories
      .filter((category) => productTypeByCategory[category] === type)
      .map((category) => sql.raw(`'${category.replaceAll("'", "''")}'`)),
    sql`, `,
  );
}

export const products = pgTable(
  "products",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    shopId: uuid("shop_id")
      .notNull()
      .references(() => shops.id),
    name: text("name").notNull(),
    description: text("description").notNull(),
    category: productCategory("category").notNull(),
    type: productType("type").notNull(),
    needsClassificationCorrection: boolean("needs_classification_correction")
      .default(false)
      .notNull(),
    photo: text("photo").notNull(),
    originalPrice: integer("original_price").notNull(),
    discountedPrice: integer("discounted_price").notNull(),
    quantity: integer("quantity").notNull(),
    expiresAt: time("expires_at"),
    status: productStatus("status").default("ACTIVE").notNull(),
    firstPublishedAt: time("first_published_at"),
    ...timestamps(),
  },
  (t) => [
    index("products_shop_idx").on(t.shopId),
    index("products_category_idx").on(t.category),
    index("products_status_idx").on(t.status),
    index("products_expiry_idx").on(t.expiresAt),
    check(
      "products_discounted_price",
      sql`${t.discountedPrice} > 0 and ${t.originalPrice} > ${t.discountedPrice}`,
    ),
    check(
      "products_quantity",
      sql`${t.quantity} >= 0 and (${t.status} <> 'ACTIVE' or ${t.quantity} > 0) and (${t.status} <> 'SOLD_OUT' or ${t.quantity} = 0)`,
    ),
    check(
      "products_category_type",
      sql`${t.needsClassificationCorrection} or (
        (${t.category} not in (${categoriesRequiring("FOOD")}) or ${t.type} = 'FOOD')
        and (${t.category} not in (${categoriesRequiring("GOODS")}) or ${t.type} = 'GOODS')
      )`,
    ),
    check(
      "products_food_expiry",
      sql`${t.type} <> 'FOOD' or ${t.expiresAt} is not null`,
    ),
  ],
);

export const reports = pgTable(
  "reports",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    reporterId: text("reporter_id")
      .notNull()
      .references(() => user.id),
    targetType: targetType("target_type").notNull(),
    productId: uuid("product_id").references(() => products.id),
    shopId: uuid("shop_id").references(() => shops.id),
    reason: reportReason("reason").notNull(),
    description: text("description"),
    status: reportStatus("status").default("PENDING").notNull(),
    targetSnapshot: jsonb("target_snapshot").$type<ReportEvidence>(),
    resolutionNote: text("resolution_note"),
    reviewedBy: text("reviewed_by").references(() => user.id),
    createdAt: time("created_at").defaultNow().notNull(),
    resolvedAt: time("resolved_at"),
  },
  (t) => [
    index("reports_status_idx").on(t.status),
    index("reports_reporter_created_idx").on(t.reporterId, t.createdAt),
    uniqueIndex("reports_pending_product_idx")
      .on(t.reporterId, t.productId)
      .where(sql`${t.status} = 'PENDING' and ${t.productId} is not null`),
    uniqueIndex("reports_pending_shop_idx")
      .on(t.reporterId, t.shopId)
      .where(sql`${t.status} = 'PENDING' and ${t.shopId} is not null`),
    check(
      "reports_one_target",
      sql`(${t.targetType} = 'PRODUCT' and ${t.productId} is not null and ${t.shopId} is null) or (${t.targetType} = 'SHOP' and ${t.shopId} is not null and ${t.productId} is null)`,
    ),
    check(
      "reports_review_metadata",
      sql`(${t.status} = 'PENDING' and ${t.reviewedBy} is null and ${t.resolvedAt} is null) or (${t.status} <> 'PENDING' and ${t.reviewedBy} is not null and ${t.resolvedAt} is not null)`,
    ),
  ],
);

export const moderationEvents = pgTable(
  "moderation_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    adminId: text("admin_id")
      .notNull()
      .references(() => user.id),
    shopId: uuid("shop_id").references(() => shops.id),
    productId: uuid("product_id").references(() => products.id),
    action: text("action").notNull(),
    note: text("note"),
    createdAt: time("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("moderation_shop_idx").on(t.shopId),
    index("moderation_product_idx").on(t.productId),
    check(
      "moderation_one_target",
      sql`num_nonnulls(${t.shopId}, ${t.productId}) = 1`,
    ),
  ],
);

export const photoFiles = pgTable("photo_files", {
  id: uuid("id").defaultRandom().primaryKey(),
  reference: text("reference").unique().notNull(),
  managed: boolean("managed").default(false).notNull(),
  createdAt: time("created_at").defaultNow().notNull(),
  withdrawnAt: time("withdrawn_at"),
  withdrawnBy: text("withdrawn_by").references(() => user.id),
  withdrawalReason: text("withdrawal_reason"),
  deletedAt: time("deleted_at"),
});
