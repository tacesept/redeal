import { notFound } from "next/navigation";
import { ProductForm } from "@/components/seller-forms";
import { Empty, PageHeading } from "@/components/ui";
import { requireViewer } from "@/lib/permissions";
import { sellerProduct } from "@/lib/seller";

export default async function EditProduct({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const viewer = await requireViewer("SELLER");
  const { product, shop } = await sellerProduct((await params).id, viewer.id);
  if (product.status === "REMOVED") notFound();
  if (shop.status !== "APPROVED")
    return <Empty title="Shop approval required" />;
  return (
    <div className="max-w-3xl">
      <PageHeading title="Edit product" />
      <ProductForm product={product} />
    </div>
  );
}
