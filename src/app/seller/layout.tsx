import { Workspace } from "@/components/ui";
import { requireViewer } from "@/lib/permissions";

export default async function SellerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireViewer("SELLER");
  return (
    <Workspace
      links={[
        ["/seller", "Overview"],
        ["/seller/products", "Listings"],
        ["/seller/settings", "Shop settings"],
      ]}
    >
      {children}
    </Workspace>
  );
}
