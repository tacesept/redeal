import Link from "next/link";
import { desc, eq, inArray } from "drizzle-orm";
import {
  AdminPager,
  adminPage,
  adminPageSize,
  HideProductForm,
} from "@/components/admin";
import {
  ModerationHistory,
  WithdrawPhotoForm,
} from "@/components/admin-evidence";
import { Badge, Empty, PageHeading } from "@/components/ui";
import { db } from "@/db";
import { moderationEvents, products, shops } from "@/db/schema";
import { requireViewer } from "@/lib/permissions";
import { formatMMK, formatYangon } from "@/lib/utils";

export default async function AdminProducts({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await requireViewer("ADMIN");
  const { page, limit, offset } = adminPage((await searchParams).page);
  const rows = await db
    .select({ product: products, shop: shops.name })
    .from(products)
    .innerJoin(shops, eq(products.shopId, shops.id))
    .orderBy(desc(products.createdAt), desc(products.id))
    .limit(limit)
    .offset(offset);
  const visibleRows = rows.slice(0, adminPageSize);
  const history = visibleRows.length
    ? await db
        .select()
        .from(moderationEvents)
        .where(
          inArray(
            moderationEvents.productId,
            visibleRows.map(({ product }) => product.id),
          ),
        )
        .orderBy(desc(moderationEvents.createdAt))
    : [];
  return (
    <>
      <PageHeading title="Product management" />
      {!rows.length ? (
        <Empty title="No products found" />
      ) : (
        <div className="panel table-wrap">
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Shop</th>
                <th>Quantity</th>
                <th>Status</th>
                <th>Moderation</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map(({ product, shop }) => (
                <tr key={product.id}>
                  <td>
                    <strong>{product.name}</strong>
                    <div>
                      <small>{formatMMK(product.discountedPrice)}</small>
                    </div>
                    {product.expiresAt && (
                      <small>
                        Expires {formatYangon(product.expiresAt)} Yangon time
                      </small>
                    )}
                  </td>
                  <td>
                    <Link href={`/admin/shops/${product.shopId}`}>{shop}</Link>
                  </td>
                  <td>{product.quantity}</td>
                  <td>
                    <Badge value={product.status} />
                  </td>
                  <td>
                    <WithdrawPhotoForm reference={product.photo} />
                    <ModerationHistory
                      events={history.filter(
                        (event) => event.productId === product.id,
                      )}
                    />
                    {product.status !== "HIDDEN" &&
                      product.status !== "REMOVED" && (
                        <HideProductForm id={product.id} name={product.name} />
                      )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <AdminPager
        path="/admin/products"
        page={page}
        more={rows.length > adminPageSize}
      />
    </>
  );
}
