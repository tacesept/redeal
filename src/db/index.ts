import { drizzle } from "drizzle-orm/node-postgres";
import { Client, Pool, type ClientConfig } from "pg";
import { databaseUrl } from "../lib/environment";
import * as schema from "./schema";

// Resolve runtime configuration when pg opens a connection.
class RuntimeClient extends Client {
  constructor(config?: ClientConfig) {
    super({ ...config, connectionString: databaseUrl(process.env) });
  }
}

const globalPool = globalThis as typeof globalThis & { redealPool?: Pool };

export const pool =
  globalPool.redealPool ??
  new Pool({
    Client: RuntimeClient,
    max: 5,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 5_000,
  });
if (process.env.NODE_ENV !== "production") globalPool.redealPool = pool;

export const db = drizzle(pool, { schema });
