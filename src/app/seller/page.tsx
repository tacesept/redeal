import Link from "next/link";
import { ShopCorrectionBadge } from "@/components/shop-correction-badge";
import { Badge, Empty, PageHeading, Stats } from "@/components/ui";
import { requireViewer } from "@/lib/permissions";
import { sellerListings, sellerShop } from "@/lib/seller";

export default async function SellerDashboard() {
  const viewer = await requireViewer("SELLER");
  const shop = await sellerShop(viewer.id);
  if (!shop)
    return (
      <>
        <PageHeading title="Seller dashboard" />
        <Empty title="Register your shop">
          <p>Submit your shop details for review to start listing deals.</p>
          <Link className="button" href="/seller/onboarding">
            Register shop
          </Link>
        </Empty>
      </>
    );
  const listings = (await sellerListings(shop.id)).filter(
    (item) => item.status !== "REMOVED",
  );
  return (
    <>
      <PageHeading title="Seller dashboard" description={shop.name}>
        {shop.status === "APPROVED" && (
          <Link className="button" href="/seller/products/new">
            Create product
          </Link>
        )}
      </PageHeading>
      <div className="stack">
        <section className="panel stack">
          <div className="inline">
            <h2>Shop verification</h2>
            <Badge value={shop.status} />
            <ShopCorrectionBadge status={shop.correctionStatus} />
          </div>
          {shop.status === "PENDING" && (
            <p>
              Your shop is awaiting admin review. Listings become available
              after approval.
            </p>
          )}
          {shop.status === "APPROVED" && (
            <p>An administrator reviewed your shop information.</p>
          )}
          {shop.reason && (
            <p>
              {shop.status === "SUSPENDED" && (
                <strong>Suspension reason </strong>
              )}
              {shop.reason}
            </p>
          )}
          {shop.correctionResponse && (
            <p>
              <strong>Admin response </strong>
              {shop.correctionResponse}
            </p>
          )}
          {shop.status === "REJECTED" && (
            <Link href="/seller/settings" className="text-link">
              Correct and resubmit your shop
            </Link>
          )}
          {shop.status === "SUSPENDED" && (
            <>
              <p>Your listings are unavailable in the marketplace.</p>
              <Link href="/seller/settings" className="text-link">
                Review or correct shop information
              </Link>
            </>
          )}
        </section>
        <Stats
          items={[
            ["Total listings", listings.length],
            [
              "Active listings",
              shop.status === "APPROVED"
                ? listings.filter(
                    (item) =>
                      item.status === "ACTIVE" &&
                      !item.expired &&
                      !item.needsClassificationCorrection,
                  ).length
                : 0,
            ],
            [
              "Sold-out listings",
              listings.filter((item) => item.status === "SOLD_OUT").length,
            ],
            [
              "Expired listings",
              listings.filter((item) => item.expired).length,
            ],
          ]}
        />
        <Link className="button secondary" href="/seller/products">
          Manage listings
        </Link>
      </div>
    </>
  );
}
