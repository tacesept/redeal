import { ActionForm } from "./action-form";
import { Badge, Field } from "./ui";
import { withdrawPhoto } from "@/app/admin/photo-actions";
import type { moderationEvents } from "@/db/schema";
import type { ReportEvidence } from "@/lib/report-evidence";
import { formatMMK, formatYangon } from "@/lib/utils";

export function WithdrawPhotoForm({ reference }: { reference: string }) {
  return (
    <details>
      <summary className="cursor-pointer text-link">Withdraw photo</summary>
      <ActionForm
        action={withdrawPhoto.bind(null, reference)}
        label="Withdraw public photo"
        secondary
        className="form-stack mt-2"
        confirm="Withdraw this file from public app delivery wherever it appears?"
      >
        <Field label="Photo withdrawal reason">
          <input name="note" required maxLength={1000} />
        </Field>
      </ActionForm>
    </details>
  );
}

export function EvidenceDetails({ evidence }: { evidence: ReportEvidence }) {
  const fields =
    evidence.type === "PRODUCT"
      ? [
          ["Product", evidence.name],
          ["Product ID", evidence.id],
          ["Description", evidence.description],
          ["Category", evidence.category],
          ["Type", evidence.productType],
          ["Original price", formatMMK(evidence.originalPrice)],
          ["Discounted price", formatMMK(evidence.discountedPrice)],
          [
            "Expiry (Yangon)",
            evidence.expiresAt
              ? formatYangon(new Date(evidence.expiresAt))
              : "No expiry",
          ],
          ["Shop", evidence.shopName],
          ["Shop ID", evidence.shopId],
        ]
      : [
          ["Shop", evidence.name],
          ["Shop ID", evidence.id],
          ["Address", evidence.address],
          ["Township", evidence.township],
          ["Coordinates", `${evidence.latitude}, ${evidence.longitude}`],
        ];
  return (
    <dl className="details-list">
      {fields.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value || "—"}</dd>
        </div>
      ))}
      <div>
        <dt>Status</dt>
        <dd>
          <Badge value={evidence.status} />
        </dd>
      </div>
    </dl>
  );
}

export function ModerationHistory({
  events,
}: {
  events: (typeof moderationEvents.$inferSelect)[];
}) {
  if (!events.length) return null;
  return (
    <details>
      <summary className="cursor-pointer text-link">Moderation history</summary>
      <ul className="stack mt-2">
        {events.map((event) => (
          <li key={event.id}>
            <div className="inline">
              <Badge
                value={
                  event.action === "HIDDEN" ? "LISTING_HIDDEN" : event.action
                }
              />
              <small>{formatYangon(event.createdAt)}</small>
            </div>
            <small>Admin ID {event.adminId}</small>
            {event.note && <p>{event.note}</p>}
          </li>
        ))}
      </ul>
    </details>
  );
}
