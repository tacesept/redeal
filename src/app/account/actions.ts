"use server";

import { and, eq, count, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { products, reports, shops, user } from "@/db/schema";
import { type ActionState, invalidInput } from "@/lib/action-state";
import { approvedShop, publicListing } from "@/lib/marketplace";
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

      const targets =
        type === "PRODUCT"
          ? await tx
              .select({ id: products.id })
              .from(products)
              .innerJoin(shops, eq(products.shopId, shops.id))
              .where(and(publicListing, eq(products.id, id)))
              .limit(1)
          : await tx
              .select({ id: shops.id })
              .from(shops)
              .where(and(approvedShop, eq(shops.id, id)))
              .limit(1);

      if (!targets.length)
        return { error: "This listing or shop is no longer available." };
      const inserted = await tx
        .insert(reports)
        .values({
          ...input.data,
          reporterId: viewer.id,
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
