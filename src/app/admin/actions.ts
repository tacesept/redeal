"use server";

import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { moderationEvents, products, reports, shops } from "@/db/schema";
import { shopStatuses } from "@/data/options";
import { type ActionState, invalidInput } from "@/lib/action-state";
import { eligibleProduct } from "@/lib/marketplace";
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
        !canReviewShop(shop, status)
      )
        return false;
      const now = new Date();
      await tx
        .update(shops)
        .set({
          status,
          ...(status === "APPROVED" && {
            firstPublishedAt: sql`coalesce(${shops.firstPublishedAt}, now())`,
          }),
          reason: status === "REJECTED" || status === "SUSPENDED" ? note : null,
          requiresCorrections:
            status === "SUSPENDED" && form.get("requireCorrections") === "on",
          correctionResponse: null,
          reviewedBy: admin.id,
          reviewedAt: now,
          updatedAt: now,
        })
        .where(eq(shops.id, id));
      if (status === "APPROVED")
        await tx
          .update(products)
          .set({ firstPublishedAt: now })
          .where(
            and(
              eq(products.shopId, id),
              eligibleProduct,
              isNull(products.firstPublishedAt),
            ),
          );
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

export async function reviewShopCorrection(
  id: string,
  revision: string,
  _state: ActionState,
  form: FormData,
): Promise<ActionState> {
  const admin = await requireViewer("ADMIN");
  const input = z
    .object({
      id: uuid,
      revision: uuid,
      decision: z.enum(["APPROVED", "REJECTED"]),
      note: moderationNote,
    })
    .safeParse({
      id,
      revision,
      decision: form.get("status"),
      note: form.get("note"),
    });
  if (!input.success) return invalidInput(input.error);

  const { decision, note } = input.data;
  if (decision === "REJECTED" && !note)
    return { error: "Enter a reason for rejecting the corrections." };

  try {
    const reviewed = await db.transaction(async (tx) => {
      const [shop] = await tx
        .select()
        .from(shops)
        .where(eq(shops.id, id))
        .for("update");
      if (
        shop?.status !== "SUSPENDED" ||
        shop.correctionStatus !== "AWAITING_REVIEW" ||
        shop.correctionRevision !== revision ||
        !shop.proposedCorrection
      )
        return false;

      const now = new Date();
      await tx
        .update(shops)
        .set({
          ...(decision === "APPROVED"
            ? {
                ...shop.proposedCorrection.details,
                status: "APPROVED",
                firstPublishedAt: sql`coalesce(${shops.firstPublishedAt}, now())`,
                reason: null,
                reviewedBy: admin.id,
                reviewedAt: now,
                requiresCorrections: false,
                correctionStatus: null,
                correctionRevision: null,
                proposedCorrection: null,
              }
            : { correctionStatus: "REJECTED" }),
          correctionResponse: note,
          updatedAt: now,
        })
        .where(eq(shops.id, id));

      if (decision === "APPROVED")
        await tx
          .update(products)
          .set({ firstPublishedAt: now })
          .where(
            and(
              eq(products.shopId, id),
              eligibleProduct,
              isNull(products.firstPublishedAt),
            ),
          );
      await tx.insert(moderationEvents).values({
        shopId: id,
        adminId: admin.id,
        action:
          decision === "APPROVED"
            ? "CORRECTIONS_APPROVED"
            : "CORRECTIONS_REJECTED",
        note,
      });
      return true;
    });
    if (!reviewed)
      return {
        error:
          "The request changed. Reload to review the latest submitted corrections.",
      };
  } catch {
    return { error: "Could not save the correction decision. Try again." };
  }

  revalidatePath("/admin/shops");
  revalidatePath(`/admin/shops/${id}`);
  return {
    success:
      decision === "APPROVED"
        ? "Corrections approved. Shop restored."
        : "Corrections rejected. Shop remains suspended.",
  };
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
        .set({
          status: "HIDDEN",
          updatedAt: sql`greatest(clock_timestamp(), ${products.updatedAt} + interval '1 millisecond')`,
        })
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
