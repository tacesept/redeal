import { redirect } from "next/navigation";
import { ShopCorrectionBadge } from "@/components/shop-correction-badge";
import { ShopForm } from "@/components/seller-forms";
import { Badge, PageHeading } from "@/components/ui";
import { requireViewer } from "@/lib/permissions";
import { sellerShop } from "@/lib/seller";

export default async function ShopSettings() {
  const viewer = await requireViewer("SELLER");
  const shop = await sellerShop(viewer.id);
  if (!shop) redirect("/seller/onboarding");
  return (
    <div className="max-w-3xl">
      <PageHeading
        title="Shop settings"
        description="Changes to your shop’s identity, contact number, or location require a new review."
      >
        <div className="inline">
          <Badge value={shop.status} />
          <ShopCorrectionBadge status={shop.correctionStatus} />
        </div>
      </PageHeading>
      {shop.reason && (
        <p className="notice mb-4">
          {shop.status === "SUSPENDED" && <strong>Suspension reason </strong>}
          {shop.reason}
        </p>
      )}
      {shop.correctionResponse && (
        <p className="notice mb-4">
          <strong>Admin response </strong>
          {shop.correctionResponse}
        </p>
      )}
      {shop.status === "SUSPENDED" && (
        <p className="muted mb-4">
          Submit corrected details for an admin to review. Your shop and
          listings stay unavailable during review.
          {shop.proposedCorrection && " The form shows your latest submission."}
        </p>
      )}
      <ShopForm shop={shop} />
    </div>
  );
}
