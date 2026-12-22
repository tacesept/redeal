"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Field } from "./ui";
import { authClient } from "@/lib/auth-client";
import { authPath } from "@/lib/auth-return";
import { useAuthFormReady } from "./use-auth-form-ready";
import {
  email as emailRule,
  name as nameRule,
  password as passwordRule,
} from "@/lib/validation";

export function AuthForm({
  signup = false,
  seller = false,
  returnTo,
}: {
  signup?: boolean;
  seller?: boolean;
  returnTo?: string | null;
}) {
  const router = useRouter();
  const ready = useAuthFormReady();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || pending) return;
    setError("");
    const form = new FormData(event.currentTarget);
    const email = emailRule.safeParse(
      String(form.get("email")).trim().toLowerCase(),
    );
    const password = String(form.get("password"));
    const name = nameRule.safeParse(form.get("name"));
    if (
      !email.success ||
      (signup && (!name.success || !passwordRule.safeParse(password).success))
    ) {
      setError(
        "Enter a valid name and email, and use a password of at least 12 characters.",
      );
      return;
    }

    setPending(true);
    try {
      const result =
        signup && name.success
          ? await authClient.signUp.email({
              name: name.data,
              email: email.data,
              password,
              role: seller ? "SELLER" : "BUYER",
              callbackURL: authPath("/login", returnTo),
            })
          : await authClient.signIn.email({ email: email.data, password });
      if (result.error) {
        if (!signup && result.error.code === "EMAIL_NOT_VERIFIED") {
          router.push(authPath("/verify-email", returnTo));
          return;
        }
        setError(
          result.error.status === 429
            ? "Too many attempts. Try again in a minute."
            : signup
              ? "Could not submit registration. Check your details and try again."
              : "The email or password is incorrect.",
        );
        return;
      }
      if (signup) {
        router.push(authPath("/verify-email?sent=1", returnTo));
      } else {
        window.location.assign(authPath("/login", returnTo));
      }
    } catch {
      setError("The request failed. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form method="post" onSubmit={submit} className="form-stack">
      <fieldset className="form-stack" disabled={!ready}>
        {signup && (
          <Field label={seller ? "Owner name" : "Full name"}>
            <input
              name="name"
              autoComplete="name"
              required
              minLength={2}
              maxLength={100}
            />
          </Field>
        )}
        <Field label="Email">
          <input
            name="email"
            type="email"
            autoComplete="email"
            maxLength={254}
            required
          />
        </Field>
        <Field
          label="Password"
          help={signup ? "Use at least 12 characters." : undefined}
        >
          <input
            name="password"
            type="password"
            autoComplete={signup ? "new-password" : "current-password"}
            minLength={signup ? 12 : undefined}
            maxLength={128}
            required
          />
        </Field>
        {error && (
          <p role="alert" className="notice error">
            {error}
          </p>
        )}
        <button className="button" type="submit" disabled={pending}>
          {pending ? "Please wait…" : signup ? "Create account" : "Sign in"}
        </button>
      </fieldset>
      <noscript>
        <p className="notice">Enable JavaScript to use this form.</p>
      </noscript>
      <p className="muted">
        {signup ? (
          <>
            Have an account?{" "}
            <Link href={authPath("/login", returnTo)}>Sign in</Link>
          </>
        ) : (
          <>
            New here?{" "}
            <Link href={authPath("/register", returnTo)}>
              Create an account
            </Link>
            <br />
            <Link href="/forgot-password">Forgot password?</Link>
            <br />
            <Link href={authPath("/verify-email", returnTo)}>
              Resend verification email
            </Link>
          </>
        )}
      </p>
    </form>
  );
}
