import Link from "next/link";
import { count, eq } from "drizzle-orm";
import { PageHeading, Stats } from "@/components/ui";
import { db } from "@/db";
import { products, reports, shops, user } from "@/db/schema";
import { publicListing } from "@/lib/marketplace";
import { requireViewer } from "@/lib/permissions";

export default async function AdminDashboard() {
  await requireViewer("ADMIN");
  const [users, pending, approved, active, pendingReports] = await Promise.all([
    db.$count(user),
    db.$count(shops, eq(shops.status, "PENDING")),
    db.$count(shops, eq(shops.status, "APPROVED")),
    db
      .select({ total: count() })
      .from(products)
      .innerJoin(shops, eq(shops.id, products.shopId))
      .where(publicListing)
      .then(([row]) => row.total),
    db.$count(reports, eq(reports.status, "PENDING")),
  ]);
  return (
    <>
      <PageHeading title="Admin dashboard" />
      <Stats
        items={[
          ["Total users", users],
          ["Pending shops", pending],
          ["Approved shops", approved],
          ["Active products", active],
          ["Pending reports", pendingReports],
        ]}
      />
      <div className="inline mt-5">
        <Link href="/admin/shops?status=PENDING" className="button">
          Review pending shops
        </Link>
        <Link href="/admin/reports?status=PENDING" className="button secondary">
          Review pending reports
        </Link>
      </div>
    </>
  );
}
