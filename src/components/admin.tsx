import Link from "next/link";
import { hideProduct } from "@/app/admin/actions";
import { ActionForm } from "./action-form";
import { Field } from "./ui";

export const adminPageSize = 24;
export function adminPage(value: string | string[] | undefined) {
  const page =
    typeof value === "string" && /^\d+$/.test(value)
      ? Math.min(1000, Math.max(1, Number(value)))
      : 1;
  return { page, limit: adminPageSize + 1, offset: (page - 1) * adminPageSize };
}

export function AdminPager({
  path,
  page,
  more,
  filters,
}: {
  path: string;
  page: number;
  more: boolean;
  filters?: Record<string, string>;
}) {
  if (page === 1 && !more) return null;
  const href = (number: number) =>
    `${path}?${new URLSearchParams({ ...filters, page: String(number) })}`;
  return (
    <nav className="pagination" aria-label="Pages">
      {page > 1 && (
        <Link className="button secondary" href={href(page - 1)}>
          Previous
        </Link>
      )}
      <span>Page {page}</span>
      {more && page < 1000 && (
        <Link className="button secondary" href={href(page + 1)}>
          Next
        </Link>
      )}
    </nav>
  );
}

export function HideProductForm({ id, name }: { id: string; name: string }) {
  return (
    <details>
      <summary className="cursor-pointer text-link">Hide listing</summary>
      <ActionForm
        action={hideProduct.bind(null, id)}
        label="Hide product"
        confirm={`Hide ${name} from the marketplace?`}
        secondary
        className="form-stack mt-2"
      >
        <Field label="Moderation note (optional)">
          <input name="note" maxLength={1000} />
        </Field>
      </ActionForm>
    </details>
  );
}
