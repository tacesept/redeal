import Link from "next/link";
import { AccountEmailForm } from "@/components/account-email-form";
import { authPath, safeReportReturn } from "@/lib/auth-return";

export default async function VerifyEmail({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string; sent?: string }>;
}) {
  const query = await searchParams;
  const returnTo = safeReportReturn(query.returnTo);
  return (
    <section className="auth-page panel">
      <h1>Verify your email</h1>
      <p>
        Open the verification link before signing in. You can request a new link
        below.
      </p>
      <AccountEmailForm
        verification
        returnTo={returnTo}
        sent={query.sent === "1"}
      />
      <Link href={authPath("/login", returnTo)}>Back to sign in</Link>
    </section>
  );
}
