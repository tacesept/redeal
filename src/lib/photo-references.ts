import { sql, type SQLWrapper } from "drizzle-orm";
import { products, reports, shops } from "@/db/schema";

export function photoIsReferenced(reference: string | SQLWrapper) {
  // One database snapshot covers live records, staged corrections and all report evidence.
  return sql<boolean>`(
    exists (select 1 from ${products} where ${products.photo} = ${reference})
    or exists (select 1 from ${shops} where ${shops.photo} = ${reference}
      or ${shops.proposedCorrection}->'details'->>'photo' = ${reference})
    or exists (select 1 from ${reports} where ${reports.targetSnapshot}->>'photo' = ${reference})
  )`;
}
