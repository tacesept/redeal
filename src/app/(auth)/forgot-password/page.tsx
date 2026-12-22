import Link from "next/link";
import { AccountEmailForm } from "@/components/account-email-form";

export default function ForgotPassword() {
  return (
    <section className="auth-page panel">
      <h1>Forgot password?</h1>
      <p>Enter your account email to request a password reset.</p>
      <AccountEmailForm />
      <Link href="/login">Back to sign in</Link>
    </section>
  );
}
