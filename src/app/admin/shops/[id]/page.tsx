import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { ActionForm } from "@/components/action-form";
import { Badge, Field, PageHeading, Photo } from "@/components/ui";
import { db } from "@/db";
import { moderationEvents, shops, user } from "@/db/schema";
import { shopDecisions } from "@/lib/moderation";
import { requireViewer } from "@/lib/permissions";
import { formatYangon, mapsPreview } from "@/lib/utils";
import { uuid } from "@/lib/validation";
import { reviewShop } from "../../actions";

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
  const decisions = shopDecisions[shop.status];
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
        description="Review shop information and verify the map pin."
      >
        <Badge value={shop.status} />
      </PageHeading>
      <div className="detail-grid">
        <Photo src={shop.photo} alt={shop.name} className="detail-photo" />
        <dl className="panel details-list">
          <div>
            <dt>Owner</dt>
            <dd>
              {owner} · {email}
            </dd>
          </div>
          <div>
            <dt>Category</dt>
            <dd>{shop.category}</dd>
          </div>
          <div>
            <dt>Description</dt>
            <dd>{shop.description}</dd>
          </div>
          <div>
            <dt>Contact phone</dt>
            <dd>{shop.phone}</dd>
          </div>
          <div>
            <dt>Address</dt>
            <dd>
              {shop.address}, {shop.township}
            </dd>
          </div>
          <div>
            <dt>Coordinates</dt>
            <dd>
              {shop.latitude}, {shop.longitude} ·{" "}
              <a
                className="text-link"
                href={mapsPreview(shop.latitude, shop.longitude)}
                target="_blank"
                rel="noopener noreferrer"
              >
                View map pin
              </a>
            </dd>
          </div>
          {shop.hours && (
            <div>
              <dt>Opening hours</dt>
              <dd>{shop.hours}</dd>
            </div>
          )}
          {shop.reason && (
            <div>
              <dt>Reason</dt>
              <dd>{shop.reason}</dd>
            </div>
          )}
        </dl>
      </div>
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
