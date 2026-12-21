import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { AdminPager, adminPage, adminPageSize } from "@/components/admin";
import { Badge, Empty, Field, PageHeading, Select } from "@/components/ui";
import { shopStatuses } from "@/data/options";
import { db } from "@/db";
import { shops, user } from "@/db/schema";
import { requireViewer } from "@/lib/permissions";

export default async function AdminShops({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string }>;
}) {
  await requireViewer("ADMIN");
  const query = await searchParams;
  const status = z.enum(shopStatuses).safeParse(query.status).data;
  const { page, limit, offset } = adminPage(query.page);
  const rows = await db
    .select({ shop: shops, owner: user.name })
    .from(shops)
    .innerJoin(user, eq(shops.ownerId, user.id))
    .where(status ? eq(shops.status, status) : undefined)
    .orderBy(desc(shops.createdAt), desc(shops.id))
    .limit(limit)
    .offset(offset);

  return (
    <>
      <PageHeading title="Shop management" />
      <form action="/admin/shops" className="inline items-end mb-4">
        <Field label="Status">
          <Select
            name="status"
            value={status}
            placeholder="All statuses"
            options={shopStatuses}
          />
        </Field>
        <button className="button secondary">Filter</button>
      </form>
      {!rows.length ? (
        <Empty title="No shops found" />
      ) : (
        <div className="panel table-wrap">
          <table>
            <thead>
              <tr>
                <th>Shop</th>
                <th>Owner</th>
                <th>Township</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, adminPageSize).map(({ shop, owner }) => (
                <tr key={shop.id}>
                  <td>
                    <Link href={`/admin/shops/${shop.id}`}>{shop.name}</Link>
                  </td>
                  <td>{owner}</td>
                  <td>{shop.township}</td>
                  <td>
                    <Badge value={shop.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <AdminPager
        path="/admin/shops"
        page={page}
        more={rows.length > adminPageSize}
        filters={status ? { status } : undefined}
      />
    </>
  );
}
