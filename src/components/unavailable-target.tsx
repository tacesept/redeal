import Link from "next/link";
import { notFound } from "next/navigation";
import { Empty } from "./ui";
import { ReportForm } from "./report-form";
import { getViewer } from "@/lib/permissions";
import { wasPublic } from "@/lib/marketplace";

export async function UnavailableTarget({
  type,
  id,
}: {
  type: "PRODUCT" | "SHOP";
  id: string;
}) {
  if (!(await wasPublic(type, id))) notFound();
  const viewer = await getViewer();
  return (
    <div className="container page-space">
      <Empty title="This page is unavailable">
        <p>
          {type === "PRODUCT"
            ? "This listing is no longer available."
            : "This shop is no longer available."}
        </p>
        {viewer?.role === "BUYER" && (
          <>
            <p>
              Already visited the shop or purchased this product? Report an
              issue.
            </p>
            <ReportForm type={type} id={id} />
          </>
        )}
        <Link href="/" className="button" prefetch={false}>
          Browse deals
        </Link>
      </Empty>
    </div>
  );
}
