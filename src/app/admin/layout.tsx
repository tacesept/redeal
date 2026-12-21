import { Workspace } from "@/components/ui";
import { requireViewer } from "@/lib/permissions";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireViewer("ADMIN");
  return (
    <Workspace
      links={[
        ["/admin", "Overview"],
        ["/admin/shops", "Shops"],
        ["/admin/reports", "Reports"],
        ["/admin/products", "Products"],
        ["/admin/photos", "Photos"],
        ["/admin/users", "Users"],
      ]}
    >
      {children}
    </Workspace>
  );
}
