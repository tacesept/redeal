import { photoPath } from "@/lib/photo-path";
import { UnavailableTarget } from "@/components/unavailable-target";
import { uuid } from "@/lib/validation";
import { PublicAvailability } from "@/components/public-availability";
import { publicPageStamp } from "@/lib/public-page";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { ArrowLeft, MapPin, Phone } from "lucide-react";
import { Directions, ProductCard } from "@/components/marketplace";
import { ReportForm } from "@/components/report-form";
import { Empty, Photo } from "@/components/ui";
import { products } from "@/db/schema";
import {
  findPublicShop,
  listings,
  publicListing,
  recordPublicShops,
  recordPublicListings,
} from "@/lib/marketplace";

export const dynamic = "force-dynamic";

export default async function ShopDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const stamp = publicPageStamp();
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const shop = await findPublicShop(id);
  if (!shop)
    return (
      <PublicAvailability {...stamp}>
        <UnavailableTarget type="SHOP" id={id} />
      </PublicAvailability>
    );
  const rawPage = (await searchParams).page;
  const page =
    typeof rawPage === "string" && /^\d+$/.test(rawPage)
      ? Math.min(1000, Math.max(1, Number(rawPage)))
      : 1;
  const deals = await listings(
    and(publicListing, eq(products.shopId, shop.id)),
    13,
    (page - 1) * 12,
  );
  const visibleDeals = deals.slice(0, 12);
  if (visibleDeals.length) await recordPublicListings(visibleDeals);
  else await recordPublicShops([shop]);
  return (
    <PublicAvailability
      {...stamp}
      expiries={visibleDeals.map(({ product }) => product.expiresAt?.getTime())}
    >
      <div className="container page-space">
        <Link prefetch={false} href="/#deals" className="back-link">
          <ArrowLeft size={16} aria-hidden /> Back to deals
        </Link>
        <div className="detail-grid">
          <Photo
            src={photoPath("shop", shop.id, false, shop.updatedAt)}
            alt={shop.name}
            className="detail-photo"
            eager
            sizes="(max-width: 680px) 100vw, 50vw"
          />
          <section className="stack detail-info">
            <div className="inline">
              <span className="badge">{shop.category}</span>
              <span className="badge badge-approved">
                Shop details reviewed
              </span>
            </div>
            <h1>{shop.name}</h1>
            <p className="description">{shop.description}</p>
            <p className="inline">
              <MapPin size={17} aria-hidden /> {shop.address}, {shop.township}
            </p>
            <a
              href={`tel:${shop.phone.replace(/[^+\d]/g, "")}`}
              className="text-link inline"
            >
              <Phone size={16} aria-hidden /> {shop.phone}
            </a>
            {shop.hours && <p className="muted">{shop.hours}</p>}
            <Directions shop={shop} />
            <ReportForm type="SHOP" id={shop.id} />
          </section>
        </div>
        <div className="deals-heading">
          <h2>Available deals</h2>
        </div>
        {deals.length ? (
          <div className="deal-grid">
            {visibleDeals.map(({ product }) => (
              <ProductCard key={product.id} product={product} shop={shop} />
            ))}
          </div>
        ) : (
          <Empty title="No available products from this shop" />
        )}
        {(page > 1 || deals.length > 12) && (
          <nav className="pagination" aria-label="Shop deal pages">
            {page > 1 && (
              <Link
                prefetch={false}
                className="button secondary"
                href={`?page=${page - 1}`}
              >
                Previous
              </Link>
            )}
            <span>Page {page}</span>
            {deals.length > 12 && page < 1000 && (
              <Link
                prefetch={false}
                className="button secondary"
                href={`?page=${page + 1}`}
              >
                Next
              </Link>
            )}
          </nav>
        )}
      </div>
    </PublicAvailability>
  );
}
