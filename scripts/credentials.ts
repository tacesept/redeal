import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { drizzle } from "drizzle-orm/node-postgres";
import type { Pool } from "pg";
import { account, user } from "../src/db/schema";
import type { Role } from "../src/data/options";

export async function createCredentials(
  pool: Pool,
  input: {
    email: string;
    password: string;
    name: string;
    role: Role;
  },
) {
  const database = drizzle(pool);
  const id = randomUUID();
  const password = await hashPassword(input.password);
  return database.transaction(async (tx) => {
    const [created] = await tx
      .insert(user)
      .values({
        id,
        email: input.email,
        name: input.name,
        role: input.role,
      })
      .onConflictDoNothing({ target: user.email })
      .returning({ id: user.id });
    if (!created) return null;
    await tx.insert(account).values({
      id: randomUUID(),
      userId: id,
      accountId: id,
      providerId: "credential",
      password,
    });
    return id;
  });
}
