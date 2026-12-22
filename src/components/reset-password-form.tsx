"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Field } from "./ui";
import { useAuthFormReady } from "./use-auth-form-ready";
import { authClient } from "@/lib/auth-client";
import { password } from "@/lib/validation";

export function ResetPasswordForm({ token }: { token: string }) {
  const ready = useAuthFormReady();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [invalid, setInvalid] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || pending || invalid) return;
    const form = new FormData(event.currentTarget);
    const newPassword = password.safeParse(form.get("newPassword"));
    if (!newPassword.success) {
      setError("Use a password between 12 and 128 characters.");
      return;
    }
    if (newPassword.data !== form.get("confirmation")) {
      setError("The passwords do not match.");
      return;
    }

    setError("");
    setPending(true);
    try {
      const result = await authClient.resetPassword({
        token,
        newPassword: newPassword.data,
      });
      if (!result.error) {
        window.location.replace("/login?reset=1");
      } else if (result.error.code === "INVALID_TOKEN") {
        setInvalid(true);
      } else {
        setError(
          result.error.status === 429
            ? "Too many attempts. Try again in a minute."
            : "Could not reset your password. Try again.",
        );
      }
    } catch {
      setError("The request failed. Try again.");
    } finally {
      setPending(false);
    }
  }

  if (invalid) return <InvalidResetLink />;

  return (
    <form method="post" onSubmit={submit} className="form-stack">
      <fieldset className="form-stack" disabled={!ready}>
        <Field label="New password" help="Use at least 12 characters.">
          <input
            name="newPassword"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
            required
          />
        </Field>
        <Field label="Confirm password">
          <input
            name="confirmation"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
            required
          />
        </Field>
        {error && (
          <p role="alert" className="notice error">
            {error}
          </p>
        )}
        <button type="submit" className="button" disabled={pending}>
          {pending ? "Please wait…" : "Reset password"}
        </button>
      </fieldset>
    </form>
  );
}

export function InvalidResetLink() {
  return (
    <p role="alert" className="notice error">
      This password reset link is invalid or expired.{" "}
      <Link href="/forgot-password">Request a new link</Link>.
    </p>
  );
}
