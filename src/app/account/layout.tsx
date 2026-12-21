import { redirect } from "next/navigation";
import { Workspace } from "@/components/ui";
import { requireViewer } from "@/lib/permissions";

export default async function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const viewer = await requireViewer();
  if (viewer.role === "ADMIN") redirect("/admin");
  if (viewer.role === "SELLER") redirect("/seller");
  return (
    <Workspace
      links={[
        ["/account", "Profile"],
        ["/account/reports", "My reports"],
      ]}
    >
      {children}
    </Workspace>
  );
}
