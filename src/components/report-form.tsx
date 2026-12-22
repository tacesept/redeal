import Link from "next/link";
import { Flag } from "lucide-react";
import { submitReport } from "@/app/account/actions";
import { reportReasons } from "@/data/options";
import { authPath } from "@/lib/auth-return";
import { getViewer } from "@/lib/permissions";
import { ActionForm } from "./action-form";
import { Field, Select } from "./ui";

export async function ReportForm({
  type,
  id,
}: {
  type: "PRODUCT" | "SHOP";
  id: string;
}) {
  const viewer = await getViewer();
  if (viewer && viewer.role !== "BUYER") return null;
  const label = type === "PRODUCT" ? "Report product" : "Report shop";
  if (!viewer)
    return (
      <Link
        className="text-link inline"
        href={authPath(
          "/login",
          `/${type === "PRODUCT" ? "products" : "shops"}/${id}`,
        )}
      >
        <Flag size={15} aria-hidden /> Sign in to {label.toLowerCase()}
      </Link>
    );
  return (
    <details className="report-form">
      <summary>
        <Flag size={15} aria-hidden /> {label}
      </summary>
      <ActionForm
        action={submitReport.bind(null, type, id)}
        label="Submit report"
      >
        <Field label="Reason">
          <Select
            name="reason"
            options={reportReasons}
            placeholder="Choose a reason"
            required
          />
        </Field>
        <Field label="Explanation (optional)">
          <textarea name="description" maxLength={1000} />
        </Field>
      </ActionForm>
    </details>
  );
}
