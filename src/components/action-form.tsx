"use client";

import {
  startTransition,
  useActionState,
  type FormEvent,
  type ReactNode,
} from "react";
import type { FormAction } from "@/lib/action-state";

export function ActionForm({
  action,
  children,
  label,
  confirm,
  secondary,
  className,
}: {
  action: FormAction;
  children?: ReactNode;
  label: string;
  confirm?: string;
  secondary?: boolean;
  className?: string;
}) {
  const [state, dispatch, pending] = useActionState(action, {});
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || (confirm && !window.confirm(confirm))) return;
    const form = new FormData(event.currentTarget);
    startTransition(() => dispatch(form));
  }

  return (
    <form
      action={dispatch}
      onSubmit={submit}
      className={className ?? "form-stack"}
    >
      {children}
      {state.error && (
        <p className="notice error" role="alert">
          {state.error}
        </p>
      )}
      {state.success && (
        <p className="notice success" role="status">
          {state.success}
        </p>
      )}
      <button
        className={secondary ? "button secondary" : "button"}
        disabled={pending}
      >
        {pending ? "Saving…" : label}
      </button>
    </form>
  );
}
