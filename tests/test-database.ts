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
