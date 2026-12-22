import { WithdrawPhotoForm } from "@/components/admin-evidence";
import { photoPath } from "@/lib/photo-path";
import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { ActionForm } from "@/components/action-form";
import { ShopCorrectionBadge } from "@/components/shop-correction-badge";
import { Badge, Field, PageHeading, Photo } from "@/components/ui";
import { db } from "@/db";
import { moderationEvents, shops, user } from "@/db/schema";
import { availableShopDecisions } from "@/lib/moderation";
import { requireViewer } from "@/lib/permissions";
import { formatYangon, mapsPreview } from "@/lib/utils";
import { uuid } from "@/lib/validation";
import { reviewShop, reviewShopCorrection } from "../../actions";

export default async function ShopReview({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireViewer("ADMIN");
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const [row] = await db
    .select({ shop: shops, owner: user.name, email: user.email })
    .from(shops)
    .innerJoin(user, eq(shops.ownerId, user.id))
    .where(eq(shops.id, id))
    .limit(1);
  if (!row) notFound();
  const { shop, owner, email } = row;
  const history = await db
    .select({ event: moderationEvents, admin: user.name })
    .from(moderationEvents)
    .innerJoin(user, eq(moderationEvents.adminId, user.id))
    .where(eq(moderationEvents.shopId, shop.id))
    .orderBy(desc(moderationEvents.createdAt));
  const decisions = availableShopDecisions(shop);
  const correction = shop.proposedCorrection;
  const details = correction?.details ?? shop;
  const labels = {
    APPROVED: shop.status === "SUSPENDED" ? "Restore shop" : "Approve shop",
    REJECTED: "Reject shop",
    SUSPENDED: "Suspend shop",
  };
  return (
    <div className="stack">
      <Link href="/admin/shops" className="text-link">
        Back to shops
      </Link>
      <PageHeading
        title={shop.name}
        description={
          correction
            ? "Review the latest submitted shop details and verify the new map pin."
            : "Review shop information and verify the map pin."
        }
      >
        <div className="inline">
          <Badge value={shop.status} />
          <ShopCorrectionBadge status={shop.correctionStatus} />
        </div>
      </PageHeading>
      <div className="detail-grid">
        <Photo
          src={photoPath(
            correction ? "correction" : "shop",
            shop.id,
            true,
            shop.updatedAt,
          )}
          alt={details.name}
          className="detail-photo"
        />
        <dl className="panel details-list">
          <div>
            <dt>Owner</dt>
            <dd>
              {owner} · {email}
            </dd>
          </div>
          <div>
            <dt>Category</dt>
            <dd>{details.category}</dd>
          </div>
          <div>
            <dt>Description</dt>
            <dd>{details.description}</dd>
          </div>
          <div>
            <dt>Contact phone</dt>
            <dd>{details.phone}</dd>
          </div>
          <div>
            <dt>Address</dt>
            <dd>
              {details.address}, {details.township}
            </dd>
          </div>
          <div>
            <dt>Coordinates</dt>
            <dd>
              {details.latitude}, {details.longitude} ·{" "}
              <a
                className="text-link"
                href={mapsPreview(details.latitude, details.longitude)}
                target="_blank"
                rel="noopener noreferrer"
              >
                View map pin
              </a>
            </dd>
          </div>
          {details.hours && (
            <div>
              <dt>Opening hours</dt>
              <dd>{details.hours}</dd>
            </div>
          )}
          {correction && (
            <>
              <div>
                <dt>Submitted shop name</dt>
                <dd>{details.name}</dd>
              </div>
              <div>
                <dt>Address and pin before corrections</dt>
                <dd>
                  {shop.address}, {shop.township} · {shop.latitude},{" "}
                  {shop.longitude}
                </dd>
              </div>
              {correction.explanation && (
                <div>
                  <dt>Seller explanation</dt>
                  <dd>{correction.explanation}</dd>
                </div>
              )}
            </>
          )}
          {shop.reason && (
            <div>
              <dt>
                {shop.status === "SUSPENDED" ? "Suspension reason" : "Reason"}
              </dt>
              <dd>{shop.reason}</dd>
            </div>
          )}
          {shop.correctionResponse && (
            <div>
              <dt>Admin response</dt>
              <dd>{shop.correctionResponse}</dd>
            </div>
          )}
        </dl>
      </div>
      <WithdrawPhotoForm reference={details.photo} />
      {decisions.length > 0 && (
        <section className="panel stack">
          <h2>Shop decision</h2>
          <ActionForm
            action={reviewShop.bind(null, shop.id, shop.updatedAt.getTime())}
            key={shop.updatedAt.getTime()}
            label="Save decision"
            confirm="Apply this shop decision?"
          >
            <Field label="Decision">
              <select name="status" defaultValue="" required>
                <option value="">Choose a decision</option>
                {decisions.map((status) => (
                  <option key={status} value={status}>
                    {labels[status]}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              label="Reason"
              help="Required for rejection or suspension and shown to the seller."
            >
              <textarea name="note" maxLength={1000} />
            </Field>
            {shop.status === "APPROVED" && (
              <label className="checkbox-option">
                <input
                  name="requireCorrections"
                  type="checkbox"
                  defaultChecked
                />
                Require seller corrections before restoration
              </label>
            )}
          </ActionForm>
        </section>
      )}
      {shop.status === "SUSPENDED" &&
        shop.correctionStatus !== "AWAITING_REVIEW" &&
        !decisions.length && (
          <p className="notice">
            The seller must submit corrections before this shop can be restored.
          </p>
        )}
      {shop.correctionStatus === "AWAITING_REVIEW" &&
        shop.correctionRevision && (
          <section className="panel stack">
            <h2>Re-verification decision</h2>
            <ActionForm
              action={reviewShopCorrection.bind(
                null,
                shop.id,
                shop.correctionRevision,
              )}
              key={shop.correctionRevision}
              label="Save correction decision"
              confirm="Apply this re-verification decision?"
            >
              <Field label="Correction decision">
                <select name="status" defaultValue="" required>
                  <option value="">Choose a decision</option>
                  <option value="APPROVED">
                    Approve corrections and restore shop
                  </option>
                  <option value="REJECTED">
                    Reject corrections and keep suspended
                  </option>
                </select>
              </Field>
              <Field
                label="Response to seller"
                help="A reason is required when rejecting corrections."
              >
                <textarea name="note" maxLength={1000} />
              </Field>
            </ActionForm>
          </section>
        )}
      {history.length > 0 && (
        <section className="panel stack">
          <h2>Moderation history</h2>
          <ul className="stack">
            {history.map(({ event, admin }) => (
              <li key={event.id}>
                <div className="inline">
                  <Badge value={event.action} />
                  <span>
                    {admin} · {formatYangon(event.createdAt)}
                  </span>
                </div>
                {event.note && <p>{event.note}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
