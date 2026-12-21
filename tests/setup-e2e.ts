import { execFileSync } from "node:child_process";
import { Pool } from "pg";
import { testDatabase } from "./test-database";

export default async function setup() {
  const connectionString = testDatabase();
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_ENV: "development",
    DATABASE_URL: connectionString,
    DATABASE_URL_UNPOOLED: "",
    VERCEL: "",
  };
  for (const script of ["db:migrate", "db:seed"]) {
    execFileSync(process.platform === "win32" ? "pnpm.cmd" : "pnpm", [script], {
      env,
      stdio: "inherit",
    });
  }
  const pool = new Pool({ connectionString });
  try {
    await pool.query("delete from auth_rate_limits");
  } finally {
    await pool.end();
  }
}
