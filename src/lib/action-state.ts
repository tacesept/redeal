import type { ZodError } from "zod";

export type ActionState = { error?: string; success?: string };
export type FormAction = (
  state: ActionState,
  form: FormData,
) => Promise<ActionState>;

export function invalidInput(error: ZodError): ActionState {
  const issue = error.issues[0];
  const field = typeof issue.path[0] === "string" ? issue.path[0] : "";
  const label = field.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`);
  return {
    error:
      issue.code === "invalid_value" && label
        ? `Select a valid ${label}.`
        : issue.message,
  };
}
