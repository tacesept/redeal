import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { authPath, safeReportReturn } from "@/lib/auth-return";
import { getViewer } from "@/lib/permissions";

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{
    returnTo?: string;
    verified?: string;
    reset?: string;
    error?: string;
  }>;
}) {
  const query = await searchParams;
  const returnTo = safeReportReturn(query.returnTo);
  const viewer = await getViewer();
  if (viewer?.role === "SELLER") redirect("/seller");
  if (viewer?.role === "ADMIN") redirect("/admin");
  if (viewer) redirect(returnTo ?? "/account");

  return (
    <section className="auth-page panel">
      <h1>Sign in</h1>
      {query.error ? (
        <p role="alert" className="notice error">
          This verification link is invalid or expired.{" "}
          <Link href={authPath("/verify-email", returnTo)}>
            Request a new link
          </Link>
          .
        </p>
      ) : query.verified === "1" ? (
        <p role="status" className="notice">
          Email verified. You can now sign in.
        </p>
      ) : query.reset === "1" ? (
        <p role="status" className="notice">
          Password updated. Sign in with your new password.
        </p>
      ) : (
        <p>Access your account and reports.</p>
      )}
      <AuthForm returnTo={returnTo} />
    </section>
  );
}
