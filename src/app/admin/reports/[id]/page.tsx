import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { ActionForm } from "@/components/action-form";
import { HideProductForm } from "@/components/admin";
import { Badge, Field, PageHeading, Photo } from "@/components/ui";
import { db } from "@/db";
import { products, reports, shops, user } from "@/db/schema";
import { requireViewer } from "@/lib/permissions";
import { formatMMK, formatYangon } from "@/lib/utils";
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
  return (
    <div className="stack">
      <Link href="/admin/reports" className="text-link">
        Back to reports
      </Link>
      <PageHeading
        title={product?.name ?? shop?.name ?? "Report"}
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
      {product && (
        <section className="panel stack">
          <div className="inline">
            <h2>Reported listing</h2>
            <Badge value={product.status} />
          </div>
          <Photo
            src={product.photo}
            alt={product.name}
            className="form-photo"
          />
          {product.description && <p>{product.description}</p>}
          <p>
            {formatMMK(product.discountedPrice)} · {product.quantity} available
          </p>
          {product.expiresAt && (
            <p>Expires {formatYangon(product.expiresAt)} Yangon time</p>
          )}
          <Link href={`/admin/shops/${product.shopId}`} className="text-link">
            Review the listing’s shop
          </Link>
          {product.status !== "HIDDEN" && product.status !== "REMOVED" && (
            <HideProductForm id={product.id} name={product.name} />
          )}
        </section>
      )}
      {shop && (
        <Link href={`/admin/shops/${shop.id}`} className="button secondary">
          Review reported shop
        </Link>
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
