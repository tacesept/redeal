import Link from "next/link";
import { changeListing } from "../actions";
import { ActionForm } from "@/components/action-form";
import { Badge, Empty, PageHeading } from "@/components/ui";
import { requireViewer } from "@/lib/permissions";
import { sellerListings, sellerShop } from "@/lib/seller";
import { formatMMK, formatYangon } from "@/lib/utils";

export default async function ManageProducts() {
  const viewer = await requireViewer("SELLER");
  const shop = await sellerShop(viewer.id);
  const listings = shop ? await sellerListings(shop.id) : [];
  const editable = shop?.status === "APPROVED";
  return (
    <>
      <PageHeading title="Manage products">
        {editable && (
          <Link className="button" href="/seller/products/new">
            Create product
          </Link>
        )}
      </PageHeading>
      {!editable && (
        <p className="notice mb-4">
          Your shop must be approved before you can manage listings.
        </p>
      )}
      {!listings.length ? (
        <Empty title="No products yet" />
      ) : (
        <div className="panel table-wrap">
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Price</th>
                <th>Quantity</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {listings.map((product) => (
                <tr key={product.id}>
                  <td>
                    <strong>{product.name}</strong>
                    {product.expiresAt && (
                      <div>
                        <small>Expires {formatYangon(product.expiresAt)}</small>
                      </div>
                    )}
                  </td>
                  <td>{formatMMK(product.discountedPrice)}</td>
                  <td>{product.quantity}</td>
                  <td>
                    <div className="inline">
                      <Badge value={product.status} />
                      {product.needsClassificationCorrection && (
                        <Badge value="NEEDS_CORRECTION" />
                      )}
                      {product.status !== "REMOVED" && product.expired && (
                        <Badge value="EXPIRED" />
                      )}
                    </div>
                  </td>
                  <td>
                    {editable && product.status !== "REMOVED" && (
                      <div className="stack">
                        <Link href={`/seller/products/${product.id}/edit`}>
                          Edit
                        </Link>
                        {product.quantity > 0 && (
                          <ActionForm
                            action={changeListing.bind(
                              null,
                              product.id,
                              product.updatedAt.getTime(),
                              "sold-out",
                            )}
                            label="Mark sold out"
                            secondary
                          />
                        )}
                        <ActionForm
                          action={changeListing.bind(
                            null,
                            product.id,
                            product.updatedAt.getTime(),
                            "remove",
                          )}
                          label="Remove"
                          confirm={`Remove ${product.name} from your listings?`}
                          secondary
                        />
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
