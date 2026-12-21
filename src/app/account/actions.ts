"use server";

import { and, eq, count, isNotNull, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { products, reports, shops, user } from "@/db/schema";
import { type ActionState, invalidInput } from "@/lib/action-state";
import { approvedShop, publicListing } from "@/lib/marketplace";
import {
  productEvidence,
  shopEvidence,
  type ReportEvidence,
} from "@/lib/report-evidence";
import { requireViewer } from "@/lib/permissions";
import { name, reportInput, uuid } from "@/lib/validation";

export async function saveProfile(
  _state: ActionState,
  form: FormData,
): Promise<ActionState> {
  const viewer = await requireViewer("BUYER");
  const input = name.safeParse(form.get("name"));
  if (!input.success) return invalidInput(input.error);
  try {
    await db
      .update(user)
      .set({ name: input.data, updatedAt: new Date() })
      .where(eq(user.id, viewer.id));
  } catch {
    return { error: "Could not save your profile. Try again." };
  }
  revalidatePath("/account");
  return { success: "Profile updated." };
}

export async function submitReport(
  type: "PRODUCT" | "SHOP",
  id: string,
  _state: ActionState,
  form: FormData,
): Promise<ActionState> {
  const viewer = await requireViewer("BUYER");
  if (!uuid.safeParse(id).success || (type !== "PRODUCT" && type !== "SHOP")) {
    return { error: "Choose a valid report target." };
  }
  const input = reportInput.safeParse(Object.fromEntries(form));
  if (!input.success) return invalidInput(input.error);

  try {
    const result = await db.transaction(async (tx): Promise<ActionState> => {
      // Serialize submissions from the same buyer, including the rate limit check.
      await tx
        .select({ id: user.id })
        .from(user)
        .where(eq(user.id, viewer.id))
        .for("update");
      const [recent] = await tx
        .select({ total: count() })
        .from(reports)
        .where(
          and(
            eq(reports.reporterId, viewer.id),
            sql`${reports.createdAt} > now() - interval '1 hour'`,
          ),
        );
      if (recent.total >= 5)
        return {
          error: "You can submit up to five reports per hour. Try again later.",
        };

      let targetSnapshot: ReportEvidence | undefined;
      if (type === "PRODUCT") {
        // Match the shop-then-product lock order used by seller mutations.
        const [reference] = await tx
          .select({ shopId: products.shopId })
          .from(products)
          .where(eq(products.id, id));
        if (reference) {
          await tx
            .select({ id: shops.id })
            .from(shops)
            .where(eq(shops.id, reference.shopId))
            .for("share");
          const [target] = await tx
            .select({ product: products, shop: shops })
            .from(products)
            .innerJoin(shops, eq(products.shopId, shops.id))
            .where(
              and(
                eq(products.id, id),
                or(publicListing, isNotNull(products.firstPublishedAt)),
              ),
            )
            .for("share", { of: products });
          if (target)
            targetSnapshot = productEvidence(target.product, target.shop);
        }
      } else {
        const [target] = await tx
          .select()
          .from(shops)
          .where(
            and(
              eq(shops.id, id),
              or(approvedShop, isNotNull(shops.firstPublishedAt)),
            ),
          )
          .for("share");
        if (target) targetSnapshot = shopEvidence(target);
      }
      if (!targetSnapshot)
        return { error: "This target is unavailable for reporting." };
      const inserted = await tx
        .insert(reports)
        .values({
          ...input.data,
          reporterId: viewer.id,
          targetSnapshot,
          targetType: type,
          productId: type === "PRODUCT" ? id : null,
          shopId: type === "SHOP" ? id : null,
        })
        .onConflictDoNothing()
        .returning({ id: reports.id });
      return inserted.length
        ? { success: "Report submitted for review." }
        : { error: "You already have a pending report for this item." };
    });
    if (result.success) revalidatePath("/account/reports");
    return result;
  } catch {
    return { error: "Could not submit your report. Try again." };
  }
}
