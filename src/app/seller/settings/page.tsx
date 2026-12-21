import { redirect } from "next/navigation";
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
        <Badge value={shop.status} />
      </PageHeading>
      {shop.reason && <p className="notice mb-4">{shop.reason}</p>}
      {shop.status !== "SUSPENDED" && <ShopForm shop={shop} />}
    </div>
  );
}
