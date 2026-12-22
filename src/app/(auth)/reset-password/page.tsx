import {
  InvalidResetLink,
  ResetPasswordForm,
} from "@/components/reset-password-form";

export default async function ResetPassword({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string }>;
}) {
  const { token, error } = await searchParams;
  return (
    <section className="auth-page panel">
      <h1>Reset password</h1>
      {!error && typeof token === "string" && /^[a-z\d]{24}$/i.test(token) ? (
        <ResetPasswordForm token={token} />
      ) : (
        <InvalidResetLink />
      )}
    </section>
  );
}
