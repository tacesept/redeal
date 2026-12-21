import { desc, eq } from "drizzle-orm";
import { Badge, Empty, PageHeading } from "@/components/ui";
import { db } from "@/db";
import { products, reports, shops } from "@/db/schema";
import { requireViewer } from "@/lib/permissions";
import { formatYangon } from "@/lib/utils";

export default async function MyReports() {
  const viewer = await requireViewer("BUYER");
  const rows = await db
    .select({
      id: reports.id,
      product: products.name,
      shop: shops.name,
      reason: reports.reason,
      status: reports.status,
      created: reports.createdAt,
      note: reports.resolutionNote,
    })
    .from(reports)
    .leftJoin(products, eq(reports.productId, products.id))
    .leftJoin(shops, eq(reports.shopId, shops.id))
    .where(eq(reports.reporterId, viewer.id))
    .orderBy(desc(reports.createdAt));
  return (
    <>
      <PageHeading title="My reports" />
      {!rows.length ? (
        <Empty title="No submitted reports" />
      ) : (
        <div className="panel table-wrap">
          <table>
            <thead>
              <tr>
                <th>Target</th>
                <th>Reason</th>
                <th>Submitted (Yangon)</th>
                <th>Status</th>
                <th>Review note</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.product ?? row.shop}</td>
                  <td>{row.reason}</td>
                  <td>{formatYangon(row.created)}</td>
                  <td>
                    <Badge value={row.status} />
                  </td>
                  <td>{row.note ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
