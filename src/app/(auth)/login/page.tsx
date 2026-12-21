import { AuthForm } from "@/components/auth-form";
import { getViewer } from "@/lib/permissions";
import { redirect } from "next/navigation";

export default async function Login() {
  if (await getViewer()) redirect("/account");
  return (
    <section className="auth-page panel">
      <h1>Sign in</h1>
      <p>Access your account and reports.</p>
      <AuthForm />
    </section>
  );
}
