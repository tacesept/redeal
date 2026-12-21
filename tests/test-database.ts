import { Pool } from "pg";

export function testDatabase() {
  const value = process.env.E2E_DATABASE_URL;
  if (!value)
    throw new Error(
      "Set E2E_DATABASE_URL to the dedicated local database ending in _test.",
    );
  const url = new URL(value);
  if (
    !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
    !url.pathname.endsWith("_test")
  ) {
    throw new Error(
      "E2E_DATABASE_URL must point to a local database ending in _test.",
    );
  }
  return value;
}

export async function clearTestAuthLimits() {
  // Each browser suite shares a localhost IP. Reset only its dedicated fixture counters.
  const pool = new Pool({ connectionString: testDatabase() });
  try {
    await pool.query("delete from auth_rate_limits");
  } finally {
    await pool.end();
  }
}
