import { and, eq, or } from "drizzle-orm";
import { db } from "@/db";
import { photoFiles, products, reports, shops } from "@/db/schema";
import { approvedShop, publicListing } from "./marketplace";
import { getViewer } from "./permissions";
import { readImage } from "./storage";

const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};

export async function deliverImage(reference?: string, allowWithdrawn = false) {
  if (!reference) return new Response(null, { status: 404, headers });
  const [file] = await db
    .select({
      withdrawnAt: photoFiles.withdrawnAt,
      deletedAt: photoFiles.deletedAt,
    })
    .from(photoFiles)
    .where(eq(photoFiles.reference, reference))
    .limit(1);
  if (file?.deletedAt || (file?.withdrawnAt && !allowWithdrawn))
    return new Response(null, { status: 404, headers });

  const image = await readImage(reference);
  return image
    ? new Response(image.body, {
        headers: { ...headers, "Content-Type": image.contentType },
      })
    : new Response(null, { status: 404, headers });
}

export async function publicImageReference(reference: string) {
  const [product] = await db
    .select({ id: products.id })
    .from(products)
    .innerJoin(shops, eq(shops.id, products.shopId))
    .where(and(publicListing, eq(products.photo, reference)))
    .limit(1);
  if (product) return reference;
  const [shop] = await db
    .select({ id: shops.id })
    .from(shops)
    .where(and(approvedShop, eq(shops.photo, reference)))
    .limit(1);
  return shop ? reference : undefined;
}

export async function photoTarget(
  kind: string,
  id: string,
  privateView: boolean,
) {
  const viewer =
    privateView || kind === "report" || kind === "file" || kind === "correction"
      ? await getViewer()
      : null;
  const admin = viewer?.role === "ADMIN";
  const owner =
    viewer?.role === "SELLER" ? eq(shops.ownerId, viewer.id) : undefined;

  if (kind === "product") {
    const access = admin
      ? undefined
      : privateView && owner
        ? or(owner, publicListing)
        : publicListing;
    const [row] = await db
      .select({ photo: products.photo })
      .from(products)
      .innerJoin(shops, eq(shops.id, products.shopId))
      .where(and(eq(products.id, id), access))
      .limit(1);
    return { photo: row?.photo, admin };
  }
  if (kind === "shop" || kind === "correction") {
    if (kind === "correction" && !admin && !owner) return {};
    const access = admin
      ? undefined
      : kind === "correction"
        ? owner
        : privateView && owner
          ? or(owner, approvedShop)
          : approvedShop;
    const [row] = await db
      .select({
        photo: shops.photo,
        proposedCorrection: shops.proposedCorrection,
      })
      .from(shops)
      .where(and(eq(shops.id, id), access))
      .limit(1);
    return {
      photo:
        kind === "correction"
          ? row?.proposedCorrection?.details.photo
          : row?.photo,
      admin,
    };
  }
  if (kind === "report" && admin) {
    const [row] = await db
      .select({ evidence: reports.targetSnapshot })
      .from(reports)
      .where(eq(reports.id, id))
      .limit(1);
    return { photo: row?.evidence?.photo, admin };
  }
  if (kind === "file" && admin) {
    const [row] = await db
      .select({ photo: photoFiles.reference })
      .from(photoFiles)
      .where(eq(photoFiles.id, id))
      .limit(1);
    return { photo: row?.photo, admin };
  }
  return {};
}

export function photoError() {
  console.warn("Unable to serve requested photo.");
  return new Response(null, { status: 503, headers });
}
