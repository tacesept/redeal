"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { moderationEvents, products, reports, shops } from "@/db/schema";
import { shopStatuses } from "@/data/options";
import { type ActionState, invalidInput } from "@/lib/action-state";
import { canReviewShop } from "@/lib/moderation";
import { requireViewer } from "@/lib/permissions";
import { moderationNote, uuid } from "@/lib/validation";

export async function reviewShop(
  id: string,
  version: number,
  _state: ActionState,
  form: FormData,
): Promise<ActionState> {
  const admin = await requireViewer("ADMIN");
  const input = z
    .object({ id: uuid, status: z.enum(shopStatuses), note: moderationNote })
    .safeParse({ id, status: form.get("status"), note: form.get("note") });
  if (!input.success) return invalidInput(input.error);
  const { status, note } = input.data;
  if ((status === "REJECTED" || status === "SUSPENDED") && !note) {
    return { error: "Enter a reason for rejecting or suspending the shop." };
  }

  try {
    const changed = await db.transaction(async (tx) => {
      const [shop] = await tx
        .select()
        .from(shops)
        .where(eq(shops.id, id))
        .for("update");
      if (
        !shop ||
        shop.updatedAt.getTime() !== version ||
        !canReviewShop(shop.status, status)
      )
        return false;
      const now = new Date();
      await tx
        .update(shops)
        .set({
          status,
          reason: status === "REJECTED" || status === "SUSPENDED" ? note : null,
          reviewedBy: admin.id,
          reviewedAt: now,
          updatedAt: now,
        })
        .where(eq(shops.id, id));
      await tx
        .insert(moderationEvents)
        .values({ shopId: id, adminId: admin.id, action: status, note });
      return true;
    });
    if (!changed)
      return {
        error:
          "The shop changed or this decision is unavailable. Reload to review the latest details.",
      };
  } catch {
    return { error: "Could not save the decision. Try again." };
  }

  revalidatePath("/admin/shops");
  revalidatePath(`/admin/shops/${id}`);
  return { success: "Shop decision saved." };
}

export async function reviewReport(
  id: string,
  _state: ActionState,
  form: FormData,
): Promise<ActionState> {
  const admin = await requireViewer("ADMIN");
  const input = z
    .object({
      id: uuid,
      status: z.enum(["RESOLVED", "DISMISSED"]),
      note: moderationNote,
    })
    .safeParse({ id, status: form.get("status"), note: form.get("note") });
  if (!input.success) return invalidInput(input.error);

  try {
    const updated = await db
      .update(reports)
      .set({
        status: input.data.status,
        resolutionNote: input.data.note,
        reviewedBy: admin.id,
        resolvedAt: new Date(),
      })
      .where(and(eq(reports.id, id), eq(reports.status, "PENDING")))
      .returning({ id: reports.id });
    if (!updated.length)
      return { error: "This report has already been reviewed." };
  } catch {
    return { error: "Could not save the decision. Try again." };
  }
  revalidatePath("/admin/reports");
  revalidatePath(`/admin/reports/${id}`);
  return { success: "Report decision saved." };
}

export async function hideProduct(
  id: string,
  _state: ActionState,
  form: FormData,
): Promise<ActionState> {
  const admin = await requireViewer("ADMIN");
  const input = z
    .object({ id: uuid, note: moderationNote })
    .safeParse({ id, note: form.get("note") });
  if (!input.success) return invalidInput(input.error);

  try {
    const changed = await db.transaction(async (tx) => {
      const updated = await tx
        .update(products)
        .set({ status: "HIDDEN", updatedAt: new Date() })
        .where(
          and(
            eq(products.id, id),
            inArray(products.status, ["ACTIVE", "SOLD_OUT"]),
          ),
        )
        .returning({ id: products.id });
      if (!updated.length) return false;
      await tx.insert(moderationEvents).values({
        productId: id,
        adminId: admin.id,
        action: "HIDDEN",
        note: input.data.note,
      });
      return true;
    });
    if (!changed)
      return { error: "This product is already hidden or removed." };
  } catch {
    return { error: "Could not hide the listing. Try again." };
  }
  revalidatePath("/admin/products");
  return { success: "Product hidden." };
}
