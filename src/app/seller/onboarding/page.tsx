import { redirect } from "next/navigation";
import { ShopForm } from "@/components/seller-forms";
import { PageHeading } from "@/components/ui";
import { requireViewer } from "@/lib/permissions";
import { sellerShop } from "@/lib/seller";

export default async function Onboarding() {
  const viewer = await requireViewer("SELLER");
  if (await sellerShop(viewer.id)) redirect("/seller");
  return (
    <div className="max-w-3xl">
      <PageHeading
        title="Register your shop"
        description="Add the details customers will use to find your shop."
      />
      <ShopForm />
    </div>
  );
}
