import { photoPath } from "@/lib/photo-path";
import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { ActionForm } from "@/components/action-form";
import { HideProductForm } from "@/components/admin";
import { Badge, Field, PageHeading, Photo } from "@/components/ui";
import { db } from "@/db";
import { products, reports, shops, user, moderationEvents } from "@/db/schema";
import { requireViewer } from "@/lib/permissions";
import { formatYangon } from "@/lib/utils";
import {
  EvidenceDetails,
  ModerationHistory,
  WithdrawPhotoForm,
} from "@/components/admin-evidence";
import { productEvidence, shopEvidence } from "@/lib/report-evidence";
import { uuid } from "@/lib/validation";
import { reviewReport } from "../../actions";

export default async function ReportReview({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireViewer("ADMIN");
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const reviewer = alias(user, "reviewer");
  const [row] = await db
    .select({
      report: reports,
      reporter: user.name,
      reviewer: reviewer.name,
      product: products,
      shop: shops,
    })
    .from(reports)
    .innerJoin(user, eq(reports.reporterId, user.id))
    .leftJoin(reviewer, eq(reports.reviewedBy, reviewer.id))
    .leftJoin(products, eq(reports.productId, products.id))
    .leftJoin(shops, eq(reports.shopId, shops.id))
    .where(eq(reports.id, id))
    .limit(1);
  if (!row) notFound();
  const { product, shop, report } = row;
  const [productShop] = product
    ? await db.select().from(shops).where(eq(shops.id, product.shopId)).limit(1)
    : [];
  const current =
    product && productShop
      ? productEvidence(product, productShop)
      : shop
        ? shopEvidence(shop)
        : null;
  const history = current
    ? await db
        .select()
        .from(moderationEvents)
        .where(
          or(
            product ? eq(moderationEvents.productId, product.id) : undefined,
            shop || productShop
              ? eq(moderationEvents.shopId, (shop ?? productShop).id)
              : undefined,
          ),
        )
        .orderBy(desc(moderationEvents.createdAt))
    : [];
  return (
    <div className="stack">
      <Link href="/admin/reports" className="text-link">
        Back to reports
      </Link>
      <PageHeading
        title={report.targetSnapshot?.name ?? current?.name ?? "Report"}
        description={`${report.targetType.toLowerCase()} report`}
      >
        <Badge value={report.status} />
      </PageHeading>
      <dl className="panel details-list">
        <div>
          <dt>Reason</dt>
          <dd>{report.reason}</dd>
        </div>
        <div>
          <dt>Reporter</dt>
          <dd>{row.reporter}</dd>
        </div>
        <div>
          <dt>Submitted (Yangon)</dt>
          <dd>{formatYangon(report.createdAt)}</dd>
        </div>
        {report.description && (
          <div>
            <dt>Explanation</dt>
            <dd>{report.description}</dd>
          </div>
        )}
        {report.resolvedAt && (
          <div>
            <dt>Reviewed</dt>
            <dd>
              {row.reviewer} · {formatYangon(report.resolvedAt)}
            </dd>
          </div>
        )}
        {report.resolutionNote && (
          <div>
            <dt>Resolution note</dt>
            <dd>{report.resolutionNote}</dd>
          </div>
        )}
      </dl>
      <section
        className="panel stack"
        aria-label="Information captured at submission"
      >
        <h2>Information captured at submission</h2>
        {report.targetSnapshot ? (
          <>
            <EvidenceDetails evidence={report.targetSnapshot} />
            <Photo
              src={photoPath("report", report.id)}
              alt="Photo captured with report"
              className="form-photo"
            />
            <WithdrawPhotoForm reference={report.targetSnapshot.photo} />
          </>
        ) : (
          <p className="muted">
            The original snapshot is unavailable for this report.
          </p>
        )}
      </section>
      {current && (
        <section
          className="panel stack"
          aria-label="Current target information"
        >
          <h2>Current target information</h2>
          <EvidenceDetails evidence={current} />
          <Photo
            src={photoPath(
              product ? "product" : "shop",
              current.id,
              true,
              product?.updatedAt ?? shop?.updatedAt,
            )}
            alt="Current target photo"
            className="form-photo"
          />
          <WithdrawPhotoForm reference={current.photo} />
          {product && (
            <>
              <Link
                href={`/admin/shops/${product.shopId}`}
                className="text-link"
              >
                Review the listing’s shop
              </Link>
              {product.status !== "HIDDEN" && product.status !== "REMOVED" && (
                <HideProductForm id={product.id} name={product.name} />
              )}
            </>
          )}
          {shop && (
            <Link href={`/admin/shops/${shop.id}`} className="button secondary">
              Review reported shop
            </Link>
          )}
          <ModerationHistory events={history} />
        </section>
      )}
      {report.status === "PENDING" && (
        <section className="panel stack">
          <h2>Report decision</h2>
          <ActionForm
            action={reviewReport.bind(null, report.id)}
            label="Save report decision"
            confirm="Submit this report decision?"
          >
            <Field label="Decision">
              <select name="status" defaultValue="" required>
                <option value="">Choose a decision</option>
                <option value="RESOLVED">Resolve report</option>
                <option value="DISMISSED">Dismiss report</option>
              </select>
            </Field>
            <Field
              label="Resolution note (optional)"
              help="This note is visible to the buyer who submitted the report."
            >
              <textarea name="note" maxLength={1000} />
            </Field>
          </ActionForm>
        </section>
      )}
    </div>
  );
}
