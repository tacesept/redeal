import { photoPath } from "@/lib/photo-path";
import { UnavailableTarget } from "@/components/unavailable-target";
import { uuid } from "@/lib/validation";
import { PublicAvailability } from "@/components/public-availability";
import { publicPageStamp } from "@/lib/public-page";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock3, MapPin, Package } from "lucide-react";
import { Directions, Discount, Prices } from "@/components/marketplace";
import { ReportForm } from "@/components/report-form";
import { Photo } from "@/components/ui";
import { findPublicProduct, recordPublicListings } from "@/lib/marketplace";
import { formatYangon } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function ProductDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const stamp = publicPageStamp();
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const row = await findPublicProduct(id);
  if (!row)
    return (
      <PublicAvailability {...stamp}>
        <UnavailableTarget type="PRODUCT" id={id} />
      </PublicAvailability>
    );
  await recordPublicListings([row]);
  const { product, shop } = row;

  return (
    <PublicAvailability {...stamp} expiries={[product.expiresAt?.getTime()]}>
      <div className="container page-space">
        <Link prefetch={false} href="/#deals" className="back-link">
          <ArrowLeft size={16} aria-hidden /> Back to deals
        </Link>
        <div className="detail-grid">
          <Photo
            src={photoPath("product", product.id, false, product.updatedAt)}
            alt={product.name}
            className="detail-photo"
            eager
            sizes="(max-width: 680px) 100vw, 50vw"
          />
          <section className="stack detail-info">
            <div className="inline">
              <span className="badge">{product.category}</span>
              <Discount product={product} />
            </div>
            <h1>{product.name}</h1>
            <Prices product={product} />
            {product.description && (
              <p className="description">{product.description}</p>
            )}
            <div className="stack detail-meta">
              <span>
                <Package size={17} aria-hidden /> {product.quantity} available
              </span>
              {product.expiresAt && (
                <span>
                  <Clock3 size={17} aria-hidden /> Expires{" "}
                  <time dateTime={product.expiresAt.toISOString()}>
                    {formatYangon(product.expiresAt)}
                  </time>{" "}
                  Yangon time
                </span>
              )}
            </div>
            <section className="panel stack pickup">
              <div>
                <h2>
                  Pick up at{" "}
                  <Link
                    prefetch={false}
                    className="text-link"
                    href={`/shops/${shop.id}`}
                  >
                    {shop.name}
                  </Link>
                </h2>
                <p className="inline">
                  <MapPin size={16} aria-hidden /> {shop.address},{" "}
                  {shop.township}
                </p>
                {shop.hours && <p className="muted">{shop.hours}</p>}
              </div>
              <Directions shop={shop} />
            </section>
            <ReportForm type="PRODUCT" id={product.id} />
          </section>
        </div>
      </div>
    </PublicAvailability>
  );
}
