import Link from "next/link";
import { authPath, safeReportReturn } from "@/lib/auth-return";
import { AuthForm } from "@/components/auth-form";
import { getViewer } from "@/lib/permissions";
import { redirect } from "next/navigation";

export default async function Register({
  searchParams,
}: {
  searchParams: Promise<{ role?: string; returnTo?: string }>;
}) {
  if (await getViewer()) redirect("/account");
  const query = await searchParams;
  const seller = query.role === "seller";
  const returnTo = safeReportReturn(query.returnTo);
  return (
    <section className="auth-page panel">
      <h1>Create an account</h1>
      <div className="segmented" aria-label="Account type">
        <Link
          className={!seller ? "selected" : ""}
          href={authPath("/register", returnTo)}
          aria-current={!seller ? "page" : undefined}
        >
          Buyer
        </Link>
        <Link
          className={seller ? "selected" : ""}
          href={authPath("/register?role=seller", returnTo)}
          aria-current={seller ? "page" : undefined}
        >
          Seller
        </Link>
      </div>
      {seller && <p>After signing up, submit your shop for review.</p>}
      <AuthForm
        key={seller ? "seller" : "buyer"}
        signup
        seller={seller}
        returnTo={returnTo}
      />
    </section>
  );
}
