"use server";

import { randomUUID } from "node:crypto";
import { eq, and, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { photoFiles, products, shops } from "@/db/schema";
import { type ActionState, invalidInput } from "@/lib/action-state";
import { requireViewer } from "@/lib/permissions";
import { sellerProduct, sellerShop } from "@/lib/seller";
import { ImageInputError, prepareImage } from "@/lib/storage/image";
import { discardNewImage, storeImage } from "@/lib/storage";
import { moderationNote, productInput, shopInput } from "@/lib/validation";

class ListingError extends Error {}

export async function saveShop(
  version: number | null,
  _state: ActionState,
  form: FormData,
): Promise<ActionState> {
  const viewer = await requireViewer("SELLER");
  const input = shopInput.safeParse(Object.fromEntries(form));
  if (!input.success) return invalidInput(input.error);

  const current = await sellerShop(viewer.id);
  const explanation = moderationNote.safeParse(
    form.get("correctionExplanation") ?? "",
  );
  if (!explanation.success) return invalidInput(explanation.error);
  let photo: string | undefined;
  try {
    const image = await prepareImage(form.get("photo"));
    if (!image && !current) return { error: "Add a shop photo." };
    if (image) photo = await storeImage(image);

    await db.transaction(async (tx) => {
      if (photo)
        await tx.insert(photoFiles).values({ reference: photo, managed: true });
      const [shop] = await tx
        .select()
        .from(shops)
        .where(eq(shops.ownerId, viewer.id))
        .for("update");
      if ((shop?.updatedAt.getTime() ?? null) !== version) {
        throw new ListingError(
          "This shop changed. Reload the page and try again.",
        );
      }
      if (!shop) {
        if (!photo) throw new ListingError("Add a shop photo.");
        const created = await tx
          .insert(shops)
          .values({ ...input.data, ownerId: viewer.id, photo })
          .onConflictDoNothing({ target: shops.ownerId })
          .returning({ id: shops.id });
        if (!created.length)
          throw new ListingError("A shop already exists for this account.");
        return;
      }
      if (shop.status === "SUSPENDED") {
        await tx
          .update(shops)
          .set({
            correctionStatus: "AWAITING_REVIEW",
            correctionRevision: randomUUID(),
            proposedCorrection: {
              details: {
                ...input.data,
                photo:
                  photo ?? shop.proposedCorrection?.details.photo ?? shop.photo,
              },
              explanation: explanation.data,
            },
            correctionResponse: null,
            updatedAt: new Date(),
          })
          .where(eq(shops.id, shop.id));
        return;
      }
      const identityChanged = (
        [
          "name",
          "category",
          "township",
          "address",
          "latitude",
          "longitude",
          "phone",
        ] as const
      ).some((field) => shop[field] !== input.data[field]);
      const needsReview =
        shop.status === "REJECTED" ||
        (shop.status === "APPROVED" && identityChanged);

      await tx
        .update(shops)
        .set({
          ...input.data,
          photo: photo ?? shop.photo,
          updatedAt: new Date(),
          ...(needsReview && {
            status: "PENDING",
            reason: null,
            reviewedBy: null,
            reviewedAt: null,
            correctionResponse: null,
          }),
        })
        .where(eq(shops.id, shop.id));
    });
  } catch (error) {
    if (photo && error instanceof ListingError) await discardNewImage(photo);
    return {
      error:
        error instanceof ImageInputError || error instanceof ListingError
          ? error.message
          : "Could not save the shop. Try again.",
    };
  }
  revalidatePath("/seller");
  redirect("/seller");
}

export async function saveProduct(
  id: string | null,
  version: number | null,
  _state: ActionState,
  form: FormData,
): Promise<ActionState> {
  const viewer = await requireViewer("SELLER");
  const listing = id ? await sellerProduct(id, viewer.id) : undefined;
  const shop = listing?.shop ?? (await sellerShop(viewer.id));
  if (shop?.status !== "APPROVED")
    return {
      error: "Your shop must be approved before you can manage listings.",
    };

  const input = productInput.safeParse(Object.fromEntries(form));
  if (!input.success) return invalidInput(input.error);
  let photo: string | undefined;
  try {
    const image = await prepareImage(form.get("photo"));
    if (!image && !listing) return { error: "Add a product photo." };
    if (image) photo = await storeImage(image);

    await db.transaction(async (tx) => {
      if (photo)
        await tx.insert(photoFiles).values({ reference: photo, managed: true });
      const [lockedShop] = await tx
        .select()
        .from(shops)
        .where(and(eq(shops.id, shop.id), eq(shops.ownerId, viewer.id)))
        .for("update");
      if (lockedShop?.status !== "APPROVED")
        throw new ListingError("Your shop is awaiting approval.");
      let product: typeof products.$inferSelect | undefined;
      if (id) {
        [product] = await tx
          .select()
          .from(products)
          .where(and(eq(products.id, id), eq(products.shopId, shop.id)))
          .for("update");
        if (!product || product.status === "REMOVED")
          throw new ListingError("This listing is no longer editable.");
        if (product.updatedAt.getTime() !== version)
          throw new ListingError(
            "This listing changed. Reload the page and try again.",
          );
      }
      if (
        input.data.expiresAt &&
        input.data.expiresAt.getTime() <= Date.now()
      ) {
        throw new ListingError(
          "The expiry date and time must be in the future.",
        );
      }
      const status = input.data.quantity === 0 ? "SOLD_OUT" : "ACTIVE";
      if (!product) {
        if (!photo) throw new ListingError("Add a product photo.");
        await tx.insert(products).values({
          ...input.data,
          shopId: shop.id,
          photo,
          status,
          firstPublishedAt: status === "ACTIVE" ? new Date() : null,
        });
        return;
      }
      await tx
        .update(products)
        .set({
          ...input.data,
          photo: photo ?? product.photo,
          status: product.status === "HIDDEN" ? "HIDDEN" : status,
          needsClassificationCorrection: false,
          ...(status === "ACTIVE" &&
            product.status !== "HIDDEN" && {
              firstPublishedAt: sql`coalesce(${products.firstPublishedAt}, now())`,
            }),
          updatedAt: new Date(
            Math.max(Date.now(), product.updatedAt.getTime() + 1),
          ),
        })
        .where(eq(products.id, product.id));
    });
  } catch (error) {
    if (photo && error instanceof ListingError) await discardNewImage(photo);
    return {
      error:
        error instanceof ImageInputError || error instanceof ListingError
          ? error.message
          : "Could not save the listing. Try again.",
    };
  }
  revalidatePath("/seller/products");
  redirect("/seller/products");
}

export async function changeListing(
  id: string,
  version: number,
  change: "sold-out" | "remove",
  _state: ActionState,
): Promise<ActionState> {
  const viewer = await requireViewer("SELLER");
  const { shop } = await sellerProduct(id, viewer.id);
  if (change !== "sold-out" && change !== "remove")
    return { error: "Choose a valid listing action." };

  try {
    await db.transaction(async (tx) => {
      const [lockedShop] = await tx
        .select()
        .from(shops)
        .where(and(eq(shops.id, shop.id), eq(shops.ownerId, viewer.id)))
        .for("update");
      if (lockedShop?.status !== "APPROVED")
        throw new ListingError(
          "Your shop must be approved to manage listings.",
        );
      const [product] = await tx
        .select()
        .from(products)
        .where(and(eq(products.id, id), eq(products.shopId, shop.id)))
        .for("update");
      if (!product || product.status === "REMOVED")
        throw new ListingError("This listing has already been removed.");
      if (product.updatedAt.getTime() !== version)
        throw new ListingError(
          "This product was updated elsewhere. Refresh the page and try again.",
        );
      await tx
        .update(products)
        .set({
          ...(change === "remove"
            ? { status: "REMOVED" }
            : {
                quantity: 0,
                status: product.status === "HIDDEN" ? "HIDDEN" : "SOLD_OUT",
              }),
          updatedAt: new Date(Math.max(Date.now(), version + 1)),
        })
        .where(eq(products.id, id));
    });
  } catch (error) {
    return {
      error:
        error instanceof ListingError
          ? error.message
          : "Could not update the listing. Try again.",
    };
  }
  revalidatePath("/seller/products");
  return {
    success:
      change === "remove" ? "Listing removed." : "Listing marked as sold out.",
  };
}
