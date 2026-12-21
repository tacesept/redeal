import type { correctionStatuses } from "@/data/options";

export function ShopCorrectionBadge({
  status,
}: {
  status: (typeof correctionStatuses)[number] | null;
}) {
  if (!status) return null;
  return status === "AWAITING_REVIEW" ? (
    <span className="badge badge-pending">Awaiting re-verification</span>
  ) : (
    <span className="badge badge-rejected">Corrections rejected</span>
  );
}
