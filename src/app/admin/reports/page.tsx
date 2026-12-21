import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { AdminPager, adminPage, adminPageSize } from "@/components/admin";
import { Badge, Empty, Field, PageHeading, Select } from "@/components/ui";
import { reportStatuses } from "@/data/options";
import { db } from "@/db";
import { products, reports, shops } from "@/db/schema";
import { requireViewer } from "@/lib/permissions";
import { formatYangon } from "@/lib/utils";

export default async function AdminReports({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string }>;
}) {
  await requireViewer("ADMIN");
  const query = await searchParams;
  const status = z.enum(reportStatuses).safeParse(query.status).data;
  const { page, limit, offset } = adminPage(query.page);
  const rows = await db
    .select({ report: reports, product: products.name, shop: shops.name })
    .from(reports)
    .leftJoin(products, eq(reports.productId, products.id))
    .leftJoin(shops, eq(reports.shopId, shops.id))
    .where(status ? eq(reports.status, status) : undefined)
    .orderBy(desc(reports.createdAt), desc(reports.id))
    .limit(limit)
    .offset(offset);
  return (
    <>
      <PageHeading title="Report management" />
      <form action="/admin/reports" className="inline items-end mb-4">
        <Field label="Status">
          <Select
            name="status"
            value={status}
            placeholder="All statuses"
            options={reportStatuses}
          />
        </Field>
        <button className="button secondary">Filter</button>
      </form>
      {!rows.length ? (
        <Empty title="No reports found" />
      ) : (
        <div className="panel table-wrap">
          <table>
            <thead>
              <tr>
                <th>Target</th>
                <th>Reason</th>
                <th>Submitted (Yangon)</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, adminPageSize).map(({ report, product, shop }) => (
                <tr key={report.id}>
                  <td>
                    <Link href={`/admin/reports/${report.id}`}>
                      {product ?? shop}
                    </Link>
                    <div>
                      <small>{report.targetType.toLowerCase()}</small>
                    </div>
                  </td>
                  <td>{report.reason}</td>
                  <td>{formatYangon(report.createdAt)}</td>
                  <td>
                    <Badge value={report.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <AdminPager
        path="/admin/reports"
        page={page}
        more={rows.length > adminPageSize}
        filters={status ? { status } : undefined}
      />
    </>
  );
}
