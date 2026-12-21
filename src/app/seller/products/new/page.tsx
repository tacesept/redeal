import Link from "next/link";
import { ProductForm } from "@/components/seller-forms";
import { Empty, PageHeading } from "@/components/ui";
import { requireViewer } from "@/lib/permissions";
import { sellerShop } from "@/lib/seller";

export default async function NewProduct() {
  const viewer = await requireViewer("SELLER");
  const shop = await sellerShop(viewer.id);
  if (shop?.status !== "APPROVED")
    return (
      <Empty title="Shop approval required">
        <p>
          Once an administrator approves your shop, you can create listings.
        </p>
        <Link href="/seller" className="button secondary">
          View shop status
        </Link>
      </Empty>
    );
  return (
    <div className="max-w-3xl">
      <PageHeading title="Create product" />
      <ProductForm />
    </div>
  );
}
