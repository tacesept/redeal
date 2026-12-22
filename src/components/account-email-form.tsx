"use client";

import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import { authPath } from "@/lib/auth-return";
import { email } from "@/lib/validation";
import { useAuthFormReady } from "./use-auth-form-ready";
import { Field } from "./ui";

const verificationSent =
  "If this address needs verification, we’ll send a verification link. Check your inbox.";
const recoverySent =
  "If an account exists for this address, we’ll send a password reset link. Check your inbox.";

export function AccountEmailForm({
  verification = false,
  returnTo,
  sent = false,
}: {
  verification?: boolean;
  returnTo?: string | null;
  sent?: boolean;
}) {
  const ready = useAuthFormReady();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(sent);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || pending) return;
    const form = new FormData(event.currentTarget);
    const address = email.safeParse(
      String(form.get("email")).trim().toLowerCase(),
    );
    setSuccess(false);
    setError("");
    if (!address.success) {
      setError("Enter a valid email address.");
      return;
    }

    setPending(true);
    try {
      const result = verification
        ? await authClient.sendVerificationEmail({
            email: address.data,
            callbackURL: authPath("/login", returnTo),
          })
        : await authClient.requestPasswordReset({
            email: address.data,
            redirectTo: "/reset-password",
          });
      if (result.error?.status === 429) {
        setError("Too many attempts. Try again in a minute.");
      } else if (
        result.error &&
        result.error.code !== "EMAIL_ALREADY_VERIFIED"
      ) {
        setError("Could not send the request. Try again.");
      } else {
        setSuccess(true);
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
        <Field label="Email">
          <input
            name="email"
            type="email"
            autoComplete="email"
            maxLength={254}
            required
          />
        </Field>
        {success && (
          <p role="status" className="notice">
            {verification ? verificationSent : recoverySent}
          </p>
        )}
        {error && (
          <p role="alert" className="notice error">
            {error}
          </p>
        )}
        <button type="submit" className="button" disabled={pending}>
          {pending
            ? "Please wait…"
            : verification
              ? "Send verification email"
              : "Send reset link"}
        </button>
      </fieldset>
    </form>
  );
}
