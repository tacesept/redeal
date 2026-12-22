import { expect } from "@playwright/test";

export const e2eAuthSecret = "e2e-a2JRq7TDH19JVxCNBJdaxDwEz6aB4Wq3yGWv4ZTn";

export async function mailMessage(
  email: string,
  subject: string,
  origin: string,
  previousId?: string,
) {
  const port = Number(process.env.MAILPIT_UI_PORT ?? 8025);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("Set MAILPIT_UI_PORT to the local Mailpit web port.");
  const mailpit = `http://127.0.0.1:${port}`;
  const search = new URL("/api/v1/search", mailpit);
  search.searchParams.set("query", `to:${email}`);
  let id: string | undefined;
  await expect
    .poll(
      async () => {
        const response = await fetch(search);
        if (!response.ok) return false;
        const result: { messages: { ID: string; Subject: string }[] | null } =
          await response.json();
        id = result.messages?.find(
          (message) => message.Subject === subject && message.ID !== previousId,
        )?.ID;
        return Boolean(id);
      },
      { message: `Expected a ${subject} message in local Mailpit` },
    )
    .toBe(true);

  const response = await fetch(
    `${mailpit}/api/v1/message/${encodeURIComponent(id!)}`,
  );
  if (!response.ok) throw new Error("Could not load the Mailpit message.");
  const message: { Text: string } = await response.json();
  const match = message.Text.match(/https?:\/\/[^\s]+/);
  const link = match ? URL.parse(match[0]) : null;
  if (link?.origin !== origin || !link.pathname.startsWith("/api/auth/"))
    throw new Error(
      "The Mailpit message did not contain a local authentication link.",
    );
  return { id: id!, link };
}

export async function mailLink(email: string, subject: string, origin: string) {
  return (await mailMessage(email, subject, origin)).link;
}
