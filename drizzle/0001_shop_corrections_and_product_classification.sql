CREATE TYPE "public"."shop_correction_status" AS ENUM('AWAITING_REVIEW', 'REJECTED');--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "needs_classification_correction" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "shops" ADD COLUMN "requires_corrections" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "shops" ADD COLUMN "correction_status" "shop_correction_status";--> statement-breakpoint
ALTER TABLE "shops" ADD COLUMN "correction_revision" uuid;--> statement-breakpoint
ALTER TABLE "shops" ADD COLUMN "proposed_correction" jsonb;--> statement-breakpoint
ALTER TABLE "shops" ADD COLUMN "correction_response" text;--> statement-breakpoint
-- Preserve operations and data on legacy listings while excluding invalid classifications from public queries.
UPDATE "products"
SET "needs_classification_correction" = true
WHERE ("category" in ('Bakery', 'Prepared food', 'Snacks', 'Drinks', 'Fruits and vegetables') and "type" <> 'FOOD')
   OR ("category" in ('Household goods', 'Personal care') and "type" <> 'GOODS');--> statement-breakpoint
-- Earlier suspensions have no correction policy recorded. Require review before restoring them.
UPDATE "shops" SET "requires_corrections" = true WHERE "status" = 'SUSPENDED';--> statement-breakpoint
CREATE INDEX "shops_correction_status_idx" ON "shops" USING btree ("correction_status");--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_category_type" CHECK ("products"."needs_classification_correction" or (
        ("products"."category" not in ('Bakery', 'Prepared food', 'Snacks', 'Drinks', 'Fruits and vegetables') or "products"."type" = 'FOOD')
        and ("products"."category" not in ('Household goods', 'Personal care') or "products"."type" = 'GOODS')
      ));--> statement-breakpoint
ALTER TABLE "shops" ADD CONSTRAINT "shops_correction_state" CHECK ((not "shops"."requires_corrections" or "shops"."status" = 'SUSPENDED')
        and (("shops"."correction_status" is null and "shops"."correction_revision" is null and "shops"."proposed_correction" is null)
          or ("shops"."status" = 'SUSPENDED' and "shops"."correction_status" is not null and "shops"."correction_revision" is not null and "shops"."proposed_correction" is not null))
        and ("shops"."correction_status" is distinct from 'REJECTED' or "shops"."correction_response" is not null));
