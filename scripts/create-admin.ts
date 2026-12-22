import "./load-env";
import { Pool } from "pg";
import { z } from "zod";
import { createCredentials } from "./credentials";

async function main() {
  const input = z
    .object({
      email: z
        .email()
        .max(254)
        .transform((value) => value.toLowerCase()),
      password: z.string().min(16).max(128),
    })
    .safeParse({
      email: process.env.ADMIN_EMAIL?.trim(),
      password: process.env.ADMIN_PASSWORD,
    });
  if (!input.success)
    throw new Error(
      "Set ADMIN_EMAIL and an ADMIN_PASSWORD of 16–128 characters.",
    );
  const url =
    process.env.DATABASE_URL_UNPOOLED ||
    (process.env.NODE_ENV === "production"
      ? undefined
      : process.env.DATABASE_URL);
  if (!url)
    throw new Error("Set the direct connection in DATABASE_URL_UNPOOLED.");
  const pool = new Pool({
    connectionString: url,
    connectionTimeoutMillis: 5000,
  });
  try {
    const id = await createCredentials(pool, {
      ...input.data,
      name: "Administrator",
      role: "ADMIN",
    });
    if (!id)
      throw new Error(
        "That email already exists. Use a new administrator email.",
      );
    console.log(
      "Administrator created. Request a verification link on the sign-in page before signing in.",
    );
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "";
  console.error(
    /^(Set |That email )/.test(message)
      ? message
      : "Administrator creation failed. Check the database and migrations.",
  );
  process.exitCode = 1;
});
